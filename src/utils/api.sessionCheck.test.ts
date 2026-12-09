// 게임 요청 전 세션 확인이 멈출 때: 기다리는 시간, 묻는 조건, 다시 시도
import { describe, expect, it, vi } from "vitest";
import { submitWord } from "@/utils/api";
import { chooseOnSessionStall, isSessionStalled } from "@/utils/sessionCheck";
import { gameServer } from "@/test/fakeGameServer";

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

  it("오프라인인 회원 → 묻지 않고 요청을 보내지 않고 실패한다", async () => {
    fakeTimeouts();
    storedMember();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    auth.getSession.mockImplementation(never);
    const result = submitWord("사과", 1, "2026-12-10");
    const settled = result.catch(() => "failed");

    await vi.advanceTimersByTimeAsync(5000);

    expect(await settled).toBe("failed");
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
