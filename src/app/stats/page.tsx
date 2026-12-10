"use client";

import React, { useEffect, useState } from "react";
import { fetchStatsOverview } from "@/utils/api";
import { statsChangedMarker } from "@/utils/statsCache";
import { getKSTDateString } from "@/utils/date";
import { calendarRange } from "@/utils/statsCalendar";
import { logEvent } from "@/utils/amplitude";
import { shouldLogPageVisit, STATS_VISIT_LOGGED_KEY } from "@/utils/analytics";
import { StatOverviewResp } from "@/types/stats";
import { useQuery } from "@tanstack/react-query";
import { StatsSummaryHelp } from "@/components/stats/StatsSummaryHelp";
import { StatsSummaryCards } from "@/components/stats/StatsSummaryCards";
import { StatsCalendar } from "@/components/stats/StatsCalendar";
import { BarChart3 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { markStatsTooltipDismissed } from "@/components/StatsLink";
import SubpageHeader from "@/components/SubpageHeader";
import SubpageContent from "@/components/SubpageContent";
import { cn } from "@/lib/utils";

export default function StatsPage() {
  // 저장하지 않는다. 열 때마다 시도도 함께 보이는 기본 화면으로 시작한다
  const [answersOnly, setAnswersOnly] = useState(false);

  // 통계 페이지를 한 번 봤으면 메인의 통계 안내 말풍선은 더 띄우지 않는다 (docs/archive/ui/header/plan.md 4)
  useEffect(() => {
    markStatsTooltipDismissed();
  }, []);

  // 통계 페이지 방문은 하루(KST 날짜) 1회 (docs/specs/amplitude-migration Dec-48)
  useEffect(() => {
    const today = getKSTDateString();
    if (!shouldLogPageVisit(today, () => localStorage.getItem(STATS_VISIT_LOGGED_KEY))) return;
    logEvent("Stats Page Visited");
    try {
      localStorage.setItem(STATS_VISIT_LOGGED_KEY, today);
    } catch {
      // 저장하지 못하면 다음 방문에 다시 보낸다 (Dec-10)
    }
  }, []);

  // 1. Fetch Session
  const { data: session, isLoading: sessionLoading } = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      return data.session;
    },
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const userId = session?.user?.id;

  // 2. Fetch Overview Stats
  // 캘린더 첫 칸부터 KST 오늘까지 조회해야 앞 칸이 비지 않는다
  const range = calendarRange();
  const { startDate, today } = range;
  // 통계는 게임 종료·기록 합치기·날짜 변경 때만 바뀌므로 시간으로 만료하지 않고, 그 표시와 날짜를 키에 넣는다
  const { data: overview, isLoading: overviewLoading, error: queryError } = useQuery({
    queryKey: ["statsOverview", userId, today, statsChangedMarker()],
    queryFn: () => fetchStatsOverview(startDate),
    enabled: !!userId,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const isLoading = sessionLoading || overviewLoading;
  const needsLogin = !sessionLoading && !userId;
  const error = needsLogin ? "로그인이 필요합니다." : queryError ? (queryError as Error).message : null;

  return (
    <div className="flex flex-col min-h-screen font-sans bg-background text-foreground">
      <main className="flex-grow flex flex-col items-center justify-start p-4 sm:p-6 md:p-8">
        
        <SubpageHeader title="개인 통계" icon={<BarChart3 className="w-7 h-7" />} current="stats" />

        <div className="w-full max-w-2xl space-y-8 flex-grow flex flex-col pb-16">
          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : error ? (
            // 게스트는 오류가 아니라 안내라서 회색, 조회 실패만 빨간색
            <div
              className={`w-full max-w-sm mx-auto p-4 rounded-md text-center border ${
                needsLogin
                  ? "bg-gray-50 text-gray-700 border-gray-200 dark:bg-zinc-800/60 dark:text-zinc-200 dark:border-zinc-700"
                  : "bg-red-50 text-red-700 border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900"
              }`}
            >
              {error}
            </div>
          ) : overview ? (
            <SubpageContent className="space-y-10">
              <section className="space-y-4">
                <h2 className="flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-800 dark:text-zinc-100 border-b pb-2">
                  요약
                  <StatsSummaryHelp />
                </h2>
                <StatsSummaryCards summary={overview.summary} />
              </section>
              
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3 border-b pb-2">
                  <h2 className="text-lg sm:text-xl font-bold text-gray-800 dark:text-zinc-100">최근 활동 기록</h2>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={answersOnly}
                    onClick={() => setAnswersOnly((v) => !v)}
                    className="flex shrink-0 items-center gap-1.5 text-sm text-gray-600 dark:text-zinc-300"
                  >
                    정답만
                    <span
                      aria-hidden
                      className={cn(
                        "relative h-[18px] w-8 rounded-full transition-colors",
                        answersOnly ? "bg-blue-600" : "bg-gray-300 dark:bg-zinc-600",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform",
                          answersOnly && "translate-x-3.5",
                        )}
                      />
                    </span>
                  </button>
                </div>
                <StatsCalendar calendar={overview.calendar} range={range} answersOnly={answersOnly} />
              </section>
            </SubpageContent>
          ) : null}
        </div>
      </main>
      
    </div>
  );
}
