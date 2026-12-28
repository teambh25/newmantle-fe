// 로직: 정답이면 연속 정답 일수를 한 번 받아 두고, 공유·결과창은 받아 둔 값만 쓴다
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeTimeouts } from "@/test/clock";
import { act, renderHook } from "@testing-library/react";
import { gameServer } from "@/test/fakeGameServer";
import { loggedInAfterGuest } from "@/test/guestLink";
import { useGuestLink } from "./useGuestLink";
import { useStreak } from "./useStreak";
import { askOnSessionStall, chooseOnSessionStall } from "@/utils/sessionCheck";

/** 로그인 확인이 멈춰 묻는 창에서 게스트로 계속을 고른 상태 */
function startTempGuest() {
  void askOnSessionStall();
  chooseOnSessionStall("guest");
}

const MEMBER_SESSION = { access_token: "test-token", user: { id: "user-1" } };
// 합치기는 로그인 세션이 있어야 보낸다. 기본은 로그인 세션, null이면 게스트이거나 토큰 갱신이 실패한 회원
const auth = vi.hoisted(() => ({ session: null as null | { access_token: string; user: { id: string } } }));
vi.mock("@/utils/supabase/client", () => {
  return {
    createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session: auth.session } }),
        getUser: async () => ({ data: { user: auth.session?.user ?? null } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
    }),
  };
});

beforeEach(() => {
  auth.session = MEMBER_SESSION;
});

const DATE = "2026-12-07";
const SOLVED = { gameCompleted: true, givenUp: false };
const PLAYING = { gameCompleted: false, givenUp: false };
const GIVEN_UP = { gameCompleted: false, givenUp: true };

type Props = { userId: string | null | undefined; game: typeof SOLVED; gameDate?: string };
const open = (props: Props) =>
  renderHook((p: Props) => useStreak({ gameDate: p.gameDate ?? DATE, userId: p.userId, game: p.game }), { initialProps: props });
const streakRequests = () => gameServer.count("streak");
/** 응답 처리가 끝날 틈을 준다 */
const settle = () => new Promise((r) => setTimeout(r, 20));
/** 값이 올 때까지 기다린다. setup.ts가 setInterval을 멈춰 waitFor의 반복 확인을 쓸 수 없다 */
async function streakOf(h: { result: { current: number | null } }, expected: number) {
  for (let i = 0; i < 50 && h.result.current !== expected; i++) await settle();
  expect(h.result.current).toBe(expected);
}

/** 홈 방문의 합치기: 페이지의 합치기 훅이 마운트되어 재시도까지 마친다 */
async function runGuestLink() {
  renderHook(() => useGuestLink());
  await act(() => vi.advanceTimersByTimeAsync(10_000));
}

describe("연속 정답 일수 조회", () => {
  it("회원, 정답 → 연속 일수를 한 번 조회해 그 값을 준다", async () => {
    gameServer.setStreak(12);
    const h = open({ userId: "user-1", game: PLAYING });
    await settle();
    expect(streakRequests()).toBe(0);

    h.rerender({ userId: "user-1", game: SOLVED });
    await streakOf(h, 12);
    expect(streakRequests()).toBe(1);
  });

  it("회원, 받아 둔 뒤 새로고침 → 다시 조회하지 않고 받아 둔 값을 준다", async () => {
    gameServer.setStreak(12);
    const first = open({ userId: "user-1", game: SOLVED });
    await streakOf(first, 12);
    first.unmount();

    const h = open({ userId: "user-1", game: SOLVED });
    await streakOf(h, 12);
    await settle();
    expect(streakRequests()).toBe(1);
  });

  it("회원, 받아 둔 값이 다른 날짜 / 다른 사용자 것 → 다시 조회한다", async () => {
    gameServer.setStreak(3);
    const yesterday = open({ userId: "user-1", game: SOLVED, gameDate: "2026-12-06" });
    await streakOf(yesterday, 3);
    yesterday.unmount();

    gameServer.setStreak(4);
    const today = open({ userId: "user-1", game: SOLVED });
    await streakOf(today, 4);
    today.unmount();

    gameServer.setStreak(1);
    const other = open({ userId: "user-2", game: SOLVED });
    await streakOf(other, 1);
    expect(streakRequests()).toBe(3);
  });

  it("회원인지 아직 모름 / 회원 포기 / 회원 진행 중 → 조회하지 않고 값 없음", async () => {
    gameServer.setStreak(12);
    const hooks = [open({ userId: undefined, game: SOLVED }), open({ userId: "user-1", game: GIVEN_UP }), open({ userId: "user-1", game: PLAYING })];
    await settle();
    expect(streakRequests()).toBe(0);
    for (const h of hooks) expect(h.result.current).toBeNull();
  });

  it("게스트로 정답 뒤 로그인, 기록 합치기 중 → 합치기가 끝난 뒤 한 번 조회한다", async () => {
    gameServer.setStreak(5);
    localStorage.setItem("newmantle_pending_link", "1");
    localStorage.setItem("newmantle_guest_id", "00000000-0000-4000-8000-000000000001");
    const link = gameServer.holdNext("stats-link");
    // 화면처럼 게임 쪽 훅이 먼저 마운트되고, 페이지의 합치기 훅이 뒤따른다
    const h = open({ userId: "user-1", game: SOLVED });
    renderHook(() => useGuestLink());
    await settle();
    expect(streakRequests()).toBe(0);

    await link.release();
    await streakOf(h, 5);
    expect(streakRequests()).toBe(1);
  });

  it("게스트로 정답 뒤 로그인, 기록 합치기가 재시도까지 실패 → 조회하지 않고 값 없음. 새로고침해도 조회하지 않는다", async () => {
    fakeTimeouts();
    gameServer.setStreak(5);
    loggedInAfterGuest();
    for (let i = 0; i < 4; i++) gameServer.failNext("stats-link");
    // 화면처럼 게임 쪽 훅이 먼저 마운트되고, 페이지의 합치기 훅이 뒤따른다
    const h = open({ userId: "user-1", game: SOLVED });
    await runGuestLink();
    expect(gameServer.count("stats-link")).toBe(4);
    expect(streakRequests()).toBe(0);
    expect(h.result.current).toBeNull();
    h.unmount();

    const again = open({ userId: "user-1", game: SOLVED });
    await settle();
    expect(streakRequests()).toBe(0);
    expect(again.result.current).toBeNull();
  });

  it("합치기 실패 뒤 다음 방문에 합치기 성공 → 그때 한 번 조회한다", async () => {
    fakeTimeouts();
    gameServer.setStreak(5);
    loggedInAfterGuest();
    for (let i = 0; i < 4; i++) gameServer.failNext("stats-link");
    await runGuestLink();
    expect(streakRequests()).toBe(0);

    const h = open({ userId: "user-1", game: SOLVED });
    await runGuestLink();
    await streakOf(h, 5);
    expect(streakRequests()).toBe(1);
  });

  it("조회 실패 → 값 없음, 다시 열면 다시 조회한다", async () => {
    gameServer.setStreak(7);
    gameServer.failNext("streak");
    const first = open({ userId: "user-1", game: SOLVED });
    await settle();
    expect(first.result.current).toBeNull();
    expect(streakRequests()).toBe(1);
    first.unmount();

    const h = open({ userId: "user-1", game: SOLVED });
    await streakOf(h, 7);
    expect(streakRequests()).toBe(2);
  });
});

it("임시 게스트(로그인이 늦어 게스트로 계속), 정답 → 회원 연속 일수를 조회하지 않는다", async () => {
  startTempGuest();
  const h = open({ userId: "user-1", game: SOLVED });
  await settle();
  expect(streakRequests()).toBe(0);
  expect(h.result.current).toBeNull();
});

it("회원이 받아 둔 값이 있음 → 임시 게스트가 되어도 받아 둔 값을 준다", async () => {
  localStorage.setItem("newmantle_streak", JSON.stringify({ date: DATE, userId: "user-1", streak: 9 }));
  startTempGuest();
  const h = open({ userId: "user-1", game: SOLVED });
  await streakOf(h, 9);
  expect(streakRequests()).toBe(0);
});

describe("게스트", () => {
  const streakAuth = () => gameServer.requests.filter((r) => r.kind === "streak").map((r) => r.auth);

  it("게스트가 맞힘 → 게스트로 한 번 조회해 그 값을 준다. 새로고침해도 다시 조회하지 않는다", async () => {
    auth.session = null;
    localStorage.setItem("newmantle_guest_id", "00000000-0000-4000-8000-000000000001");
    gameServer.setStreak(3);
    const first = open({ userId: null, game: SOLVED });
    await streakOf(first, 3);
    first.unmount();

    await streakOf(open({ userId: null, game: SOLVED }), 3);
    expect(streakAuth()).toEqual([{ guestId: "00000000-0000-4000-8000-000000000001" }]);
  });

  it("로그인하려다 그만둔 게스트(합칠 기록 표시만 남음) → 합치기를 기다리지 않고 조회한다", async () => {
    auth.session = null;
    loggedInAfterGuest();
    gameServer.setStreak(3);
    await streakOf(open({ userId: null, game: SOLVED }), 3);
  });

  it("게스트가 받아 둔 뒤 로그인 → 게스트 값을 쓰지 않고 합치기 뒤 회원으로 다시 조회한다", async () => {
    auth.session = null;
    loggedInAfterGuest();
    gameServer.setStreak(3);
    const guest = open({ userId: null, game: SOLVED });
    await streakOf(guest, 3);
    guest.unmount();

    auth.session = MEMBER_SESSION;
    gameServer.setStreak(9);
    const h = open({ userId: "user-1", game: SOLVED });
    await settle();
    expect(h.result.current).toBeNull();
    renderHook(() => useGuestLink());
    await streakOf(h, 9);
    expect(streakAuth().at(-1)).toEqual({ token: "test-token" });
  });
});

describe("회원인데 토큰 갱신이 실패해 세션이 없음", () => {
  it("맞힘 → 조회하지도 저장하지도 않고, 로그인이 복구된 뒤 화면을 다시 열면 회원으로 조회한다", async () => {
    auth.session = null;
    gameServer.setStreak(1);
    const first = open({ userId: "user-1", game: SOLVED });
    await settle();
    expect(streakRequests()).toBe(0);
    expect(first.result.current).toBeNull();
    first.unmount();

    auth.session = MEMBER_SESSION;
    gameServer.setStreak(30);
    await streakOf(open({ userId: "user-1", game: SOLVED }), 30);
  });
});

it("로그인 장애로 회원인지 모르고 토큰도 없음 → 게스트로 조회하지 않는다", async () => {
  auth.session = null;
  const h = open({ userId: undefined, game: SOLVED });
  await settle();
  expect(streakRequests()).toBe(0);
  expect(h.result.current).toBeNull();
});
