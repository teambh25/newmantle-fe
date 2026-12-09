// 게임 요청 전 세션 확인이 멈출 때: 기다리는 시간, 묻는 조건, 다시 시도
import { describe, expect, it, vi } from "vitest";
import { getHint, getRecentAnswer, submitWord } from "@/utils/api";
import { chooseOnSessionStall, isLoginAvailable, isSessionStalled } from "@/utils/sessionCheck";
import { gameServer } from "@/test/fakeGameServer";
import * as amplitude from "@amplitude/analytics-browser";

const auth = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: auth.getSession } }),
}));

const MEMBER = { data: { session: { access_token: "member-token" } } };
const NO_SESSION = { data: { session: null } };
const never = () => new Promise<never>(() => {});
/** ms 뒤에 value로 끝나는 세션 확인 */
const after = (ms: number, value: unknown) => () => new Promise((r) => setTimeout(() => r(value), ms));

/** 이 브라우저에 로그인 세션이 저장된 회원 */
function storedMember() {
  document.cookie = "sb-test-auth-token=base64-session; path=/";
}

function fakeTimeouts() {
  vi.useRealTimers();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
}

const guesses = () => gameServer.requests.filter((r) => r.kind === "guess");

describe("세션 확인이 기다리는 시간 안에 끝나지 않을 때", () => {
  it("로그인 세션이 저장된 회원 → 요청을 보내지 않고 묻는다", async () => {
    fakeTimeouts();
    storedMember();
    auth.getSession.mockImplementation(never);
    submitWord("사과", 1, "2026-12-10").catch(() => {}); // 테스트가 끝나면 setup이 질문을 닫아 실패로 끝난다

    await vi.advanceTimersByTimeAsync(4999);
    expect(isSessionStalled()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isSessionStalled()).toBe(true);
    expect(guesses()).toHaveLength(0);
  });

  it("다시 시도, 이번에는 세션 확인이 끝남 → 회원 토큰으로 요청이 간다", async () => {
    fakeTimeouts();
    storedMember();
    auth.getSession.mockImplementation(never);
    const result = submitWord("사과", 1, "2026-12-10");
    await vi.advanceTimersByTimeAsync(5000);

    auth.getSession.mockResolvedValue(MEMBER);
    chooseOnSessionStall("retry");
    await vi.advanceTimersByTimeAsync(0);

    await expect(result).resolves.toMatchObject({ word: "사과" });
    expect(isSessionStalled()).toBe(false);
    expect(guesses().map((r) => r.auth)).toEqual([{ token: "member-token" }]);
  });

  it("다시 시도해도 또 멈춤 → 기다리는 시간 뒤 다시 묻는다", async () => {
    fakeTimeouts();
    storedMember();
    auth.getSession.mockImplementation(never);
    submitWord("사과", 1, "2026-12-10").catch(() => {}); // 테스트가 끝나면 setup이 질문을 닫아 실패로 끝난다
    await vi.advanceTimersByTimeAsync(5000);

    chooseOnSessionStall("retry");
    await vi.advanceTimersByTimeAsync(4999);
    expect(isSessionStalled()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isSessionStalled()).toBe(true);
    expect(guesses()).toHaveLength(0);
  });

  it("묻는 창을 고르지 않고 닫음 → 요청을 보내지 않고 실패한다", async () => {
    fakeTimeouts();
    storedMember();
    auth.getSession.mockImplementation(never);
    const result = submitWord("사과", 1, "2026-12-10");
    await vi.advanceTimersByTimeAsync(5000);

    chooseOnSessionStall("cancel");

    await expect(result).rejects.toThrow();
    expect(guesses()).toHaveLength(0);
  });

  it("오프라인인 회원 → 묻지 않고 기다리는 시간 뒤 요청을 보내지 않고 실패한다", async () => {
    fakeTimeouts();
    storedMember();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    auth.getSession.mockImplementation(never);
    let failed = false;
    submitWord("사과", 1, "2026-12-10").catch(() => (failed = true));

    await vi.advanceTimersByTimeAsync(4999);
    expect(failed).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(failed).toBe(true);
    expect(isSessionStalled()).toBe(false);
    expect(guesses()).toHaveLength(0);
  });

  it("저장된 로그인 세션이 없는 게스트 → 묻지 않고 끝날 때까지 기다려 게스트로 요청이 간다", async () => {
    fakeTimeouts();
    auth.getSession.mockImplementation(after(8000, NO_SESSION));
    const result = submitWord("사과", 1, "2026-12-10");

    await vi.advanceTimersByTimeAsync(8000);

    await expect(result).resolves.toMatchObject({ word: "사과" });
    expect(isSessionStalled()).toBe(false);
    expect(guesses().map((r) => r.auth?.guestId)).toEqual([expect.any(String)]);
  });
});

describe("묻는 동안 다른 요청도 멈춤 (단어 제출 뒤 2초에 힌트)", () => {
  /** 단어 제출과 2초 뒤 힌트가 함께 멈추고, 제출 쪽에서 창이 뜬 상태 */
  async function bothStalled() {
    fakeTimeouts();
    storedMember();
    auth.getSession.mockImplementation(never);
    const word = submitWord("사과", 1, "2026-12-10");
    await vi.advanceTimersByTimeAsync(2000);
    const hint = getHint("2026-12-10", 999);
    await vi.advanceTimersByTimeAsync(3000);
    expect(isSessionStalled()).toBe(true);
    return { word, hint };
  }

  it("게스트로 계속 → 힌트의 기다리는 시간이 끝나도 다시 묻지 않고, 두 요청 모두 같은 임시 id로 간다", async () => {
    const { word, hint } = await bothStalled();
    chooseOnSessionStall("guest");
    await vi.advanceTimersByTimeAsync(2000);

    expect(isSessionStalled()).toBe(false);
    await expect(word).resolves.toMatchObject({ word: "사과" });
    await expect(hint).resolves.toBeDefined();
    const ids = gameServer.requests.map((r) => r.auth?.guestId);
    expect(ids).toEqual([expect.any(String), ids[0]]);
  });

  it("다시 시도, 또 멈춤 → 힌트의 기다리는 시간이 끝나도 바로 다시 묻지 않고, 다시 확인한 뒤 창 하나로 묻는다", async () => {
    const { word, hint } = await bothStalled();
    word.catch(() => {}); // 테스트가 끝나면 setup이 질문을 닫아 실패로 끝난다
    hint.catch(() => {});
    chooseOnSessionStall("retry");
    await vi.advanceTimersByTimeAsync(2000);
    expect(isSessionStalled()).toBe(false);

    await vi.advanceTimersByTimeAsync(3000);
    expect(isSessionStalled()).toBe(true);
    chooseOnSessionStall("cancel");
    await vi.advanceTimersByTimeAsync(5000);
    expect(isSessionStalled()).toBe(false);
    expect(gameServer.requests).toHaveLength(0);
  });
});

it("세션 확인이 게임 요청 제한(3초)보다 늦게, 기다리는 시간 안에 끝남 → 묻지 않고 회원으로 요청이 간다", async () => {
  fakeTimeouts();
  storedMember();
  auth.getSession.mockImplementation(after(4000, MEMBER));
  const result = submitWord("사과", 1, "2026-12-10");

  await vi.advanceTimersByTimeAsync(4000);

  await expect(result).resolves.toMatchObject({ word: "사과" });
  expect(isSessionStalled()).toBe(false);
  expect(guesses().map((r) => r.auth)).toEqual([{ token: "member-token" }]);
});

describe("기록 없이 게스트로 계속 (임시 게스트)", () => {
  /** 저장된 게스트 id가 있는 회원이 멈춘 단어 제출에서 게스트로 계속을 고른다. 그 요청의 결과를 돌려준다 */
  async function chooseGuest() {
    fakeTimeouts();
    storedMember();
    localStorage.setItem("newmantle_guest_id", "stored-guest-id");
    auth.getSession.mockImplementation(never);
    const result = submitWord("사과", 1, "2026-12-10");
    await vi.advanceTimersByTimeAsync(5000);
    chooseOnSessionStall("guest");
    await vi.advanceTimersByTimeAsync(0);
    return result;
  }

  it("게스트로 계속 → 멈췄던 요청이 저장된 게스트 id와 다른 임시 id로 가고, 게스트 id·합치기 표시는 그대로", async () => {
    await expect(chooseGuest()).resolves.toMatchObject({ word: "사과" });

    const tempId = guesses()[0].auth?.guestId;
    expect(tempId).toEqual(expect.any(String));
    expect(tempId).not.toBe("stored-guest-id");
    expect(guesses()[0].auth?.token).toBeUndefined();
    expect(localStorage.getItem("newmantle_guest_id")).toBe("stored-guest-id");
    expect(localStorage.getItem("newmantle_pending_link")).toBeNull();
    // 임시 id는 메모리에만 둔다
    expect(JSON.stringify({ ...localStorage })).not.toContain(tempId);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(tempId);
    expect(document.cookie).not.toContain(tempId);
  });

  it("임시 게스트 → 단어 제출·힌트·포기가 세션 확인 없이 모두 같은 임시 id로 간다", async () => {
    await chooseGuest();
    const calls = auth.getSession.mock.calls.length;

    await submitWord("바다", 2, "2026-12-10");
    await getHint("2026-12-10", 999);
    await getRecentAnswer("2026-12-10");

    const ids = gameServer.requests.map((r) => r.auth);
    expect(new Set(ids.map((a) => a?.guestId)).size).toBe(1);
    expect(ids.every((a) => a?.token === undefined)).toBe(true);
    expect(auth.getSession.mock.calls.length).toBe(calls);
  });

  it("게스트로 계속 → 임시 게스트 시작 이벤트를 그 임시 id와 함께 한 번 보낸다", async () => {
    await chooseGuest();
    await submitWord("바다", 2, "2026-12-10");

    const sent = vi.mocked(amplitude.track).mock.calls.filter(([name]) => name === "Temp Guest Started");
    expect(sent).toEqual([["Temp Guest Started", { temp_guest_id: guesses()[0].auth?.guestId }]]);
  });

  it("개발 서버에 고정 게스트 id가 있음 → 게스트로 계속 → 임시 id로 고정 id를 쓰고, 저장된 게스트 id는 그대로", async () => {
    // 개발 기록을 운영 서버에서 골라낼 수 있게 한다
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_DEV_GUEST_ID", "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
    await chooseGuest();

    expect(guesses()[0].auth?.guestId).toBe("aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee");
    expect(localStorage.getItem("newmantle_guest_id")).toBe("stored-guest-id");
  });

  it("임시 게스트, 세션 확인이 계속 멈춤 → 로그인 가능으로 바뀌지 않고, 멈춘 확인이 끝날 때까지 다음 확인을 하지 않는다", async () => {
    await chooseGuest();
    const calls = auth.getSession.mock.calls.length;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(isLoginAvailable()).toBe(false);
    // 확인 요청이 쌓이지 않는다
    expect(auth.getSession.mock.calls.length).toBe(calls + 1);
  });

  it("임시 게스트, 세션 확인이 끝났지만 세션이 지워짐 → 로그인 가능으로 바뀌지 않는다 (새로고침해도 회원이 아니다)", async () => {
    await chooseGuest();
    auth.getSession.mockResolvedValue(NO_SESSION);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(isLoginAvailable()).toBe(false);
  });

  it("임시 게스트, 회원 세션이 돌아옴 → 다음 확인(30초) 때 로그인 가능으로 바뀐다", async () => {
    await chooseGuest();
    auth.getSession.mockResolvedValue(MEMBER);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(isLoginAvailable()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await vi.advanceTimersByTimeAsync(0); // 세션 확인 응답 처리
    expect(isLoginAvailable()).toBe(true);
  });

  it("임시 게스트에서 새로고침 → 회원으로 다시 세션을 확인한다", async () => {
    await chooseGuest();

    vi.resetModules();
    const fresh = await import("@/utils/api");
    auth.getSession.mockResolvedValue(MEMBER);
    await fresh.submitWord("바다", 2, "2026-12-10");

    expect(guesses().at(-1)?.auth).toEqual({ token: "member-token" });
  });
});
