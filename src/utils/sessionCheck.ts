import { logEvent } from "@/utils/amplitude";
import { devGuestId } from "@/utils/guestId";
import { createClient } from "@/utils/supabase/client";

// 게임 요청 전 로그인 세션 확인이 멈출 때 회원에게 고르게 하는 상태.
// 세션 확인(토큰 갱신)은 게임 요청의 시간 제한으로 끊을 수 없어서, 여기서 기다리는 시간을 따로 둔다.

/** 세션 확인을 이만큼 기다려도 안 끝나면 회원에게 묻는다 (ms) */
export const SESSION_WAIT_MS = 5000;
/** 임시 게스트인 동안 로그인이 돌아왔는지 이 간격으로 확인한다 (ms). Supabase 자동 갱신 주기와 같다 */
export const LOGIN_RECHECK_MS = 30_000;

/** retry: 회원으로 다시 확인, guest: 기록 없이 게스트로 계속, cancel: 고르지 않고 창을 닫음(이번 요청은 실패) */
export type StallChoice = "retry" | "guest" | "cancel";

/** 이 브라우저에 로그인 세션이 저장돼 있는지. Supabase 브라우저 클라이언트는 세션을 sb-<프로젝트>-auth-token 쿠키(길면 .0, .1로 나눔)에 둔다 */
export function hasStoredSession(cookie: string = document.cookie): boolean {
  return cookie.split(";").some((c) => /^sb-.+-auth-token(\.\d+)?=./.test(c.trim()));
}

/** promise가 ms 안에 끝나면(성공·실패 모두) true */
export async function settlesWithin(promise: Promise<unknown>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), ms);
  });
  try {
    return await Promise.race([promise.then(() => true, () => true), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// 임시 게스트 id. 메모리에만 두어 새로고침하면 끝난다. 저장하지 않으니 합칠 수도 없다
let tempGuestId: string | null = null;
// 임시 게스트인 동안 회원 세션이 다시 확인되면 true. 새로고침하면 회원으로 돌아갈 수 있다는 뜻이다
let loginAvailable = false;
let recheckTimer: ReturnType<typeof setInterval> | null = null;
let recheckInFlight = false;

/** 회원 세션이 돌아왔는지 본다. 세션 확인이 멈춰 있으면 끝날 때까지 다음 확인을 건너뛴다 */
function recheckLogin() {
  if (recheckInFlight) return;
  recheckInFlight = true;
  createClient()
    .auth.getSession()
    .then(({ data: { session } }) => {
      // 세션이 지워졌으면(갱신 토큰 만료 등) 새로고침해도 회원이 아니므로 그대로 둔다
      if (!session?.access_token || !tempGuestId) return;
      loginAvailable = true;
      stopRecheck();
      notify();
    })
    .catch(() => {})
    .finally(() => {
      recheckInFlight = false;
    });
}

function stopRecheck() {
  if (recheckTimer) clearInterval(recheckTimer);
  recheckTimer = null;
}

// 묻는 중인 질문 하나. 그 사이 다른 요청(단어 제출·힌트 등)도 같은 답을 기다린다
let pending: { promise: Promise<StallChoice>; resolve: (c: StallChoice) => void } | null = null;
// 받은 답의 수와 마지막 답. 창이 뜬 뒤에 기다리는 시간이 끝난 요청이 이미 나온 답을 따르게 한다
let answers = 0;
let lastChoice: StallChoice = "cancel";
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** 지금까지 받은 답의 수. 세션 확인을 시작할 때 받아 두었다가 askOnSessionStall에 넘긴다 */
export function stallAnswerCount(): number {
  return answers;
}

/**
 * 회원에게 묻고 답을 기다린다. since 뒤로 다른 요청이 이미 답을 받았으면 다시 묻지 않고 그 답을 준다.
 * 겹친 요청(단어 제출 뒤 힌트 등)이 답한 직후에 창을 또 띄우지 않게 한다
 */
export function askOnSessionStall(since: number = answers): Promise<StallChoice> {
  if (answers !== since) return Promise.resolve(lastChoice);
  if (!pending) {
    let resolve!: (c: StallChoice) => void;
    const promise = new Promise<StallChoice>((r) => (resolve = r));
    pending = { promise, resolve };
    notify();
  }
  return pending.promise;
}

export function chooseOnSessionStall(choice: StallChoice) {
  if (!pending) return;
  const { resolve } = pending;
  pending = null;
  answers++;
  lastChoice = choice;
  if (choice === "guest" && !tempGuestId) {
    // 개발 서버는 운영 서버에서 개발 기록을 골라낼 수 있게 고정 게스트 id를 쓴다
    tempGuestId = devGuestId() ?? crypto.randomUUID();
    // 장애 뒤 영향 받은 회원 수를 세고, 서버 로그의 게스트 기록과 맞춰 보는 데 쓴다
    logEvent("Temp Guest Started", { temp_guest_id: tempGuestId });
    recheckTimer = setInterval(recheckLogin, LOGIN_RECHECK_MS);
  }
  resolve(choice);
  notify();
}

export function isSessionStalled(): boolean {
  return pending !== null;
}

/** 게스트로 계속을 골라 임시 게스트로 플레이 중이면 그 id */
export function getTempGuestId(): string | null {
  return tempGuestId;
}

export function isTempGuest(): boolean {
  return tempGuestId !== null;
}

/** 임시 게스트인데 로그인이 다시 가능해졌는지. 새로고침 전까지는 계속 임시 게스트로 보낸다 */
export function isLoginAvailable(): boolean {
  return loginAvailable;
}

/** 테스트 사이 초기화 (실제로는 새로고침이 한다) */
export function resetSessionCheck() {
  chooseOnSessionStall("cancel");
  stopRecheck();
  tempGuestId = null;
  loginAvailable = false;
  recheckInFlight = false;
  notify();
}

/** 묻는 창 상태, 임시 게스트 여부, 로그인 가능 여부가 바뀌면 부른다 */
export function subscribeSessionStall(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
