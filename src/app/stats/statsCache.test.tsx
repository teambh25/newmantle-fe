// 통계 조회 캐시: 기록이 바뀔 때(게임 종료, 게스트 기록 합치기, 날짜 변경)만 통계 페이지가 다시 조회한다
import { describe, expect, it, vi } from "vitest";
import { render, renderHook, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { gameServer } from "@/test/fakeGameServer";
import { renderGame } from "@/test/gameHarness";
import { KST_AFTERNOON, KST_BEFORE_MIDNIGHT, KST_MIDNIGHT, setClock } from "@/test/clock";
import { useGuestLink } from "@/hooks/useGuestLink";
import StatsPage from "./page";

// 통계는 로그인한 사용자만 조회한다. setup.ts의 게스트 대신 로그인 세션을 준다
vi.mock("@/utils/supabase/client", () => {
  const session = { access_token: "test-token", user: { id: "user-1" } };
  return {
    createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session } }),
        getUser: async () => ({ data: { user: session.user } }),
        signOut: async () => ({ error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
      // 헤더의 계정 영역이 닉네임을 조회한다
      from: () => ({
        select: () => ({ eq: () => ({ single: async () => ({ data: { nickname: "tester" } }) }) }),
      }),
    }),
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

/** 앱처럼 한 QueryClient를 두고 통계 페이지를 열고 닫는다 */
function statsVisits() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return async () => {
    const view = render(
      <QueryClientProvider client={client}>
        <StatsPage />
      </QueryClientProvider>
    );
    await screen.findByRole("heading", { name: "요약" });
    view.unmount();
  };
}

/** 합치기 요청의 응답 처리가 끝날 때까지 기다린다. setClock이 setInterval을 멈춰 waitFor의 반복 확인을 쓸 수 없다 */
async function linkFinished() {
  for (let i = 0; i < 50 && localStorage.getItem("newmantle_guest_id") !== null; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  expect(localStorage.getItem("newmantle_guest_id")).toBeNull();
}

const statsRequests = () => gameServer.requests.filter((r) => r.kind === "stats");
const minutesLater = (min: number) => vi.setSystemTime(Date.now() + min * 60 * 1000);

describe("통계 조회 캐시", () => {
  it("통계를 본 뒤 게임 중 입력·힌트만 하고 10분 뒤 다시 들어가면 → 다시 조회하지 않음", async () => {
    setClock("Asia/Seoul", KST_AFTERNOON);
    const visit = statsVisits();
    await visit();

    const h = renderGame();
    await h.submit("단어", 300);
    await h.hint();
    minutesLater(10);
    await visit();

    expect(statsRequests()).toHaveLength(1);
  });

  it("통계를 본 뒤 정답을 맞히고 다시 들어가면 → 다시 조회", async () => {
    setClock("Asia/Seoul", KST_AFTERNOON);
    const visit = statsVisits();
    await visit();
    await visit();
    expect(statsRequests()).toHaveLength(1);

    const h = renderGame();
    await h.submitAnswer();
    await visit();

    expect(statsRequests()).toHaveLength(2);
  });

  it("통계를 본 뒤 포기하고 다시 들어가면 → 다시 조회", async () => {
    setClock("Asia/Seoul", KST_AFTERNOON);
    const visit = statsVisits();
    await visit();
    await visit();
    expect(statsRequests()).toHaveLength(1);

    const h = renderGame();
    await h.giveUp();
    await visit();

    expect(statsRequests()).toHaveLength(2);
  });

  it("통계를 본 뒤 게스트 기록 합치기가 끝나고 다시 들어가면 → 다시 조회", async () => {
    setClock("Asia/Seoul", KST_AFTERNOON);
    const visit = statsVisits();
    await visit();
    await visit();
    expect(statsRequests()).toHaveLength(1);

    localStorage.setItem("newmantle_pending_link", "1");
    localStorage.setItem("newmantle_guest_id", "00000000-0000-4000-8000-000000000001");
    renderHook(() => useGuestLink());
    await linkFinished();
    await visit();

    expect(statsRequests()).toHaveLength(2);
  });

  it("통계를 본 뒤 KST 날짜가 바뀌고 다시 들어가면 → 새 날짜 범위(끝 2026-11-11)로 다시 조회", async () => {
    setClock("Asia/Seoul", KST_BEFORE_MIDNIGHT);
    const visit = statsVisits();
    await visit();
    await visit();
    expect(statsRequests()).toHaveLength(1);

    vi.setSystemTime(new Date(KST_MIDNIGHT));
    await visit();

    expect(statsRequests()).toHaveLength(2);
    const url = new URL(statsRequests()[1].path, "http://localhost");
    expect(url.searchParams.get("end_date")).toBe("2026-11-11");
  });
});
