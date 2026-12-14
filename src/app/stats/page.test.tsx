// 화면 레벨: 통계 화면의 조회 범위가 캘린더 범위와 같은지. KST 날짜 계산은 utils/statsCalendar.test.ts에서 검증한다
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setClock } from "@/test/clock";
import type { StatOverviewResp } from "@/types/stats";
import { amplitudeEvents } from "@/test/gameHarness";
import StatsPage from "./page";

const signOut = vi.hoisted(() => vi.fn(async () => ({ error: null })));

// 통계 화면은 로그인한 사용자만 조회한다. setup.ts의 게스트 대신 로그인 세션을 준다
vi.mock("@/utils/supabase/client", () => {
  const session = { access_token: "test-token", user: { id: "user-1" } };
  return {
    createClient: () => ({
      auth: {
        getSession: async () => ({ data: { session } }),
        getUser: async () => ({ data: { user: session.user } }),
        signOut,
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

const OVERVIEW: StatOverviewResp = {
  calendar: [],
  summary: {
    total_success_days: 0,
    total_played_days: 0,
    success_rate: 0,
    current_streak: 0,
    max_streak: 0,
    avg_guess_when_correct: 0,
    avg_hints_when_correct: 0,
  },
};

describe("통계 화면", () => {
  it("KST 오늘 2026-12-08 → 조회 시작일은 캘린더 첫 칸 2025-12-14, 종료일은 보내지 않음", async () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    const statsUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        statsUrls.push(String(input));
        return { ok: true, status: 200, json: async () => OVERVIEW } as Response;
      })
    );

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <StatsPage />
      </QueryClientProvider>
    );

    await waitFor(() => expect(statsUrls.some((u) => u.includes("/v2/stats"))).toBe(true));
    const url = new URL(statsUrls.find((u) => u.includes("/v2/stats"))!, "http://localhost");
    expect(url.searchParams.get("start_date")).toBe("2025-12-14");
    expect(url.searchParams.has("end_date")).toBe(false);
  });
});

describe("통계 유도 말풍선", () => {
  it("통계 페이지에 들어가면 stats-tooltip-dismissed 저장", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => OVERVIEW }) as Response)
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <StatsPage />
      </QueryClientProvider>
    );
    await waitFor(() => expect(localStorage.getItem("stats-tooltip-dismissed")).not.toBeNull());
  });
});

describe("통계 페이지 방문", () => {
  it("오늘 보낸 기록이 없을 때 → 통계 페이지를 열고 닫았다 다시 열면 → Stats Page Visited 1회", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => OVERVIEW }) as Response)
    );
    const open = () =>
      render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <StatsPage />
        </QueryClientProvider>
      );

    open().unmount();
    open();
    expect(amplitudeEvents("Stats Page Visited")).toHaveLength(1);
  });
});

describe("캘린더 정답만 보기", () => {
  it("서버 캘린더에 도전한 날·정답인 날·휴식일 → 정답을 고르면 도전한 날만 기록 없음으로, 전체로 돌아오면 다시 도전으로", async () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    const overview: StatOverviewResp = {
      ...OVERVIEW,
      calendar: [
        { date: "2026-12-05", status: "FAIL" },
        { date: "2026-12-06", status: "SUCCESS_WITH_HINT" },
        { date: "2026-12-07", status: "OUTAGE" },
      ],
    };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => overview }) as Response));
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <StatsPage />
      </QueryClientProvider>
    );
    // 칸에는 접근 가능한 이름이 없어, 칸이 보여 주는 단계를 속성으로 읽는다
    const levelOf = (date: string) =>
      container.querySelector(`[data-date="${date}"] [data-level]`)?.getAttribute("data-level");

    await user.click(await screen.findByRole("radio", { name: "정답" }));
    expect(levelOf("2026-12-05")).toBe("NONE");
    expect(levelOf("2026-12-06")).toBe("SUCCESS_WITH_HINT");
    expect(levelOf("2026-12-07")).toBe("OUTAGE");

    await user.click(screen.getByRole("radio", { name: "전체" }));
    expect(levelOf("2026-12-05")).toBe("FAIL");
  });
});
