// 로직: 결과창을 열 때마다 오늘의 통계를 받고, 새 값이 오기 전이나 실패하면 직전 값을 준다
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { DAILY_RESULT, gameServer } from "@/test/fakeGameServer";
import { loggedInAfterGuest } from "@/test/guestLink";
import { useGuestLink } from "./useGuestLink";
import type { Viewer } from "./useAuthUser";
import { useDailyResult } from "./useDailyResult";
import { askOnSessionStall, chooseOnSessionStall, getTempGuestId } from "@/utils/sessionCheck";

const auth = vi.hoisted(() => ({ session: null as null | { access_token: string } }));
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: async () => ({ data: { session: auth.session } }) } }),
}));

beforeEach(() => {
  auth.session = null;
});

const DATE = "2026-12-07";
type Props = { viewer: Viewer; userId?: string; gameDate?: string };
const open = (props: Props) =>
  renderHook((p: Props) => useDailyResult({ gameDate: p.gameDate ?? DATE, viewer: p.viewer, userId: p.userId ?? null }), { initialProps: props });
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));
async function load(h: ReturnType<typeof open>) {
  act(() => h.result.current.load());
  await settle();
}
const requests = () => gameServer.requests.filter((r) => r.kind === "daily");

describe("누구의 통계인지", () => {
  it("게스트 / 회원 → 자기 인증으로 게임 날짜의 통계를 받는다", async () => {
    localStorage.setItem("newmantle_guest_id", "00000000-0000-4000-8000-000000000001");
    const guest = open({ viewer: "guest" });
    await load(guest);
    expect(guest.result.current.data).toEqual(DAILY_RESULT);

    auth.session = { access_token: "test-token" };
    await load(open({ viewer: "member" }));
    expect(requests()).toMatchObject([
      { path: `/v2/stats/daily/${DATE}`, auth: { guestId: "00000000-0000-4000-8000-000000000001" } },
      { path: `/v2/stats/daily/${DATE}`, auth: { token: "test-token" } },
    ]);
  });

  it("임시 게스트로 끝냄 → 게임을 한 임시 게스트 id로 받는다", async () => {
    auth.session = { access_token: "test-token" };
    void askOnSessionStall();
    chooseOnSessionStall("guest");
    await load(open({ viewer: "unknown" }));
    expect(requests()[0].auth).toEqual({ guestId: getTempGuestId() });
  });

  it("회원인지 아직 모름 → 알게 된 뒤 조회한다", async () => {
    const h = open({ viewer: "loading" });
    await load(h);
    expect(requests()).toHaveLength(0);
    expect(h.result.current.loading).toBe(true);

    h.rerender({ viewer: "guest" });
    await settle();
    expect(requests()).toHaveLength(1);
    expect(h.result.current.loading).toBe(false);
  });

  it("게스트로 맞힌 뒤 로그인, 기록 합치기 중 → 합치기가 끝난 뒤 회원으로 조회한다", async () => {
    auth.session = { access_token: "test-token" };
    loggedInAfterGuest();
    const link = gameServer.holdNext("stats-link");
    const h = open({ viewer: "member" });
    renderHook(() => useGuestLink());
    await load(h);
    expect(requests()).toHaveLength(0);

    await link.release();
    await settle();
    expect(requests()).toHaveLength(1);
    expect(h.result.current.data).toEqual(DAILY_RESULT);
  });

  it("게스트 기록 합치기가 이미 실패함 → 통계 없이 기다리는 상태가 끝난다", async () => {
    auth.session = { access_token: "test-token" };
    // 실패한 뒤에는 합칠 기록 표시만 남고 합치는 중이 아니다
    loggedInAfterGuest();
    const h = open({ viewer: "member" });
    await load(h);
    expect(requests()).toHaveLength(0);
    expect(h.result.current).toMatchObject({ data: null, loading: false });
  });

  it.each<[string, Props]>([
    ["로그아웃", { viewer: "guest" }],
    ["다른 회원", { viewer: "member", userId: "b" }],
  ])("통계를 받은 뒤 다른 탭에서 %s → 이전 사용자의 통계를 주지 않는다", async (_, next) => {
    auth.session = { access_token: "a-token" };
    const h = open({ viewer: "member", userId: "a" });
    await load(h);
    expect(h.result.current.data).toEqual(DAILY_RESULT);
    h.rerender(next);
    expect(h.result.current.data).toBeNull();
  });

  it("통계를 기다리는 중에 사용자가 바뀜 → 새 사용자로 다시 조회하고, 늦게 온 이전 통계는 버린다", async () => {
    auth.session = { access_token: "a-token" };
    const h = open({ viewer: "member", userId: "a" });
    const held = gameServer.holdNext("daily");
    await load(h);
    auth.session = { access_token: "b-token" };
    h.rerender({ viewer: "member", userId: "b" });
    await settle();
    expect(requests().map((r) => r.auth)).toEqual([{ token: "a-token" }, { token: "b-token" }]);

    gameServer.setDaily({ top_percent: 99 });
    await held.release();
    await settle();
    expect(h.result.current).toMatchObject({ data: DAILY_RESULT, loading: false });
  });

  it("로그인하려다 그만둔 게스트(합칠 기록 표시만 남음) → 합치기를 기다리지 않고 조회한다", async () => {
    loggedInAfterGuest();
    await load(open({ viewer: "guest" }));
    expect(requests()).toHaveLength(1);
  });
});

describe("다시 열 때", () => {
  it("다시 조회하고, 새 값이 오기 전에는 직전 값을 준다", async () => {
    const h = open({ viewer: "guest" });
    await load(h);

    gameServer.setDaily({ top_percent: 40 });
    const held = gameServer.holdNext("daily");
    await load(h);
    expect(h.result.current.data?.top_percent).toBe(29);

    await held.release();
    await settle();
    expect(h.result.current.data?.top_percent).toBe(40);
  });

  it("조회 실패 → 직전 값을 그대로 준다", async () => {
    const h = open({ viewer: "guest" });
    await load(h);
    gameServer.failNext("daily");
    await load(h);
    expect(h.result.current.data).toEqual(DAILY_RESULT);
  });

  it("먼저 보낸 조회가 나중에 옴 → 나중에 보낸 조회의 값을 지킨다", async () => {
    const h = open({ viewer: "guest" });
    const held = gameServer.holdNext("daily");
    await load(h);
    await load(h);
    expect(h.result.current.data).toEqual(DAILY_RESULT);
    // 늦게 온 첫 응답은 다른 값이다
    gameServer.setDaily({ top_percent: 99 });
    await held.release();
    await settle();
    expect(h.result.current.data).toEqual(DAILY_RESULT);
  });
});

it.each([500, 404])("첫 조회 실패(%i) → 통계 없음, 기다리는 상태가 끝난다", async (status) => {
  gameServer.failNext("daily", status);
  const h = open({ viewer: "guest" });
  await load(h);
  expect(h.result.current).toMatchObject({ data: null, loading: false });
});

it("날짜가 바뀌어 새 퀴즈 → 어제 통계를 주지 않는다", async () => {
  const h = open({ viewer: "guest" });
  await load(h);
  h.rerender({ viewer: "guest", gameDate: "2026-12-08" });
  expect(h.result.current.data).toBeNull();
});
