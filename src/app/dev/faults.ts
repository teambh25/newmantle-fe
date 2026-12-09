// 개발 전용: 게임 요청을 다음 한 번 실패시켜 실패 화면을 본다 (docs/tasks/ui/dev-page/plan.md)
// 대기 중인 실패는 localStorage에 두고, /dev 페이지가 쓰고 DevBadge가 읽어 적용한다.

export type FaultTarget = "guess" | "hint" | "consonant" | "giveUp";

export const DEV_FAULTS_KEY = "newmantle_dev_faults";
/** 같은 탭 안에서 대기 목록이 바뀌었음을 알린다 (storage 이벤트는 다른 탭에만 감) */
export const DEV_FAULTS_EVENT = "newmantle-dev-faults";

export const TARGET_LABELS: Record<FaultTarget, string> = {
  guess: "단어 제출",
  hint: "힌트",
  consonant: "초성 힌트",
  giveUp: "포기",
};

/** 게임 v2 요청 주소의 종류. 게임 요청이 아니면 null */
function targetOf(url: string): FaultTarget | null {
  const m = url.match(/\/v2\/quizzes\/[^/]+\/(guess\/|hint\/(\d+)|give-up)/);
  if (!m) return null;
  if (m[1] === "give-up") return "giveUp";
  if (m[1] === "guess/") return "guess";
  return m[2] === "0" ? "consonant" : "hint";
}

/** 이 요청을 실패시켜야 하면 그 종류 하나를 뺀 대기 목록, 아니면 null. 같은 종류가 여럿이면 연속으로 실패 */
export function takeFault(url: string, pending: FaultTarget[]): FaultTarget[] | null {
  const target = targetOf(url);
  const i = target ? pending.indexOf(target) : -1;
  if (i < 0) return null;
  return [...pending.slice(0, i), ...pending.slice(i + 1)];
}

/** 대기 목록 표시: "단어 제출 2번·힌트" */
export function faultSummary(pending: FaultTarget[]): string {
  const counts = new Map<FaultTarget, number>();
  pending.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
  return Array.from(counts, ([t, n]) => (n > 1 ? `${TARGET_LABELS[t]} ${n}번` : TARGET_LABELS[t])).join("·");
}

export function readFaults(): FaultTarget[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEV_FAULTS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeFaults(pending: FaultTarget[]) {
  if (pending.length) localStorage.setItem(DEV_FAULTS_KEY, JSON.stringify(pending));
  else localStorage.removeItem(DEV_FAULTS_KEY);
  window.dispatchEvent(new Event(DEV_FAULTS_EVENT));
}

// 세션 확인 멈춤: 켜 두는 동안 로그인 세션 확인(getSession)이 끝나지 않는다. 장애처럼 계속되므로 한 번이 아니라 끌 때까지.
// 실제 멈춤은 토큰 만료가 가까울 때만 생겨 원할 때 재현할 수 없어서 둔다 (docs/specs/auth-outage-guest Dec-7)
export const DEV_SESSION_STALL_KEY = "newmantle_dev_session_stall";

export function readSessionStall(): boolean {
  return localStorage.getItem(DEV_SESSION_STALL_KEY) === "1";
}

export function writeSessionStall(on: boolean) {
  if (on) localStorage.setItem(DEV_SESSION_STALL_KEY, "1");
  else localStorage.removeItem(DEV_SESSION_STALL_KEY);
  window.dispatchEvent(new Event(DEV_FAULTS_EVENT));
}
