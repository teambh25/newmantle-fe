// 로직: 로그인 직후 게스트 기록 합치기. 실패하면 게스트 id와 합치기 표시를 남겨 다음 방문에 다시 합친다
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { fakeTimeouts } from "@/test/clock";
import { gameServer } from "@/test/fakeGameServer";
import { loggedInAfterGuest } from "@/test/guestLink";
import { useGuestLink } from "./useGuestLink";

const SESSION = { access_token: "test-token", user: { id: "user-1" } };
// 케이스마다 로그인 여부를 바꾼다. beforeEach가 로그인으로 되돌린다
const auth = vi.hoisted(() => ({ session: null as unknown }));

vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: auth.session } }),
      getUser: async () => ({ data: { user: (auth.session as typeof SESSION | null)?.user ?? null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  }),
}));

/** 홈 방문: 합치기 훅이 마운트되어 재시도(1·2·4초 간격)까지 마치고 떠난다 */
async function visitHome() {
  const h = renderHook(() => useGuestLink());
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  h.unmount();
}

const linkRequests = () => gameServer.count("stats-link");

beforeEach(() => {
  auth.session = SESSION;
  // 재시도 간격(setTimeout)을 가짜로
  fakeTimeouts();
});

describe("게스트 기록 합치기", () => {
  it("로그인 직후, 합치기가 재시도까지 실패 → 다음 방문에 다시 합치고, 성공한 뒤에는 더 보내지 않는다", async () => {
    loggedInAfterGuest();
    for (let i = 0; i < 4; i++) gameServer.failNext("stats-link");
    await visitHome();
    expect(linkRequests()).toBe(4);

    await visitHome();
    expect(linkRequests()).toBe(5);

    await visitHome();
    expect(linkRequests()).toBe(5);
  });

  it("로그인 직후, 게스트 id 형식 오류(422) → 다시 보내지 않고, 다음 방문에도 보내지 않는다", async () => {
    loggedInAfterGuest();
    gameServer.failNext("stats-link", 422);
    await visitHome();
    expect(linkRequests()).toBe(1);

    await visitHome();
    expect(linkRequests()).toBe(1);
  });

  it("합칠 기록이 남은 채 로그아웃 상태로 방문 → 보내지 않고, 로그인한 뒤 방문에 합친다", async () => {
    loggedInAfterGuest();
    auth.session = null;
    await visitHome();
    expect(linkRequests()).toBe(0);

    auth.session = SESSION;
    await visitHome();
    expect(linkRequests()).toBe(1);
  });

  it("로그인 직후, 합치는 중에 홈이 한 번 더 열림 → 합치기 요청은 한 번만 나간다", async () => {
    loggedInAfterGuest();
    const held = gameServer.holdNext("stats-link");
    const first = renderHook(() => useGuestLink());
    await act(() => vi.advanceTimersByTimeAsync(0));
    renderHook(() => useGuestLink());
    await act(() => vi.advanceTimersByTimeAsync(0));
    await held.release();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    first.unmount();
    expect(linkRequests()).toBe(1);
  });
});
