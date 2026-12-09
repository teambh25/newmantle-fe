"use client";

import React, { useEffect } from "react";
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
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ChevronLeft, BarChart3 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import AuthButton from "@/components/AuthButton";
import { markStatsTooltipDismissed } from "@/components/StatsLink";
import { SettingsButton } from "@/components/SettingsButton";
import { useUITheme } from "@/hooks/useUITheme";

export default function StatsPage() {
  const router = useRouter();
  const { theme, setTheme } = useUITheme();

  // 통계 페이지를 한 번 봤으면 메인의 통계 안내 말풍선은 더 띄우지 않는다 (docs/tasks/ui/header/plan.md 4)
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
  const error = !sessionLoading && !userId ? "로그인이 필요합니다." : queryError ? (queryError as Error).message : null;

  return (
    <div className="flex flex-col min-h-screen font-sans bg-background text-foreground">
      <main className="flex-grow flex flex-col items-center justify-start p-4 sm:p-6 md:p-8">
        
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-2xl flex flex-row items-center justify-between mb-6 mt-2 sm:mt-0"
        >
          <div className="flex items-center gap-2 sm:gap-4">
            <Button variant="ghost" size="icon" onClick={() => router.back()} className="-ml-2 sm:-ml-4">
              <ChevronLeft className="w-6 h-6" />
            </Button>
            <div className="flex items-center gap-2 relative top-[2px]">
              <BarChart3 className="w-6 h-6 sm:w-7 sm:h-7 text-blue-600" />
              <h1 className="text-xl sm:text-2xl font-bold text-blue-600 leading-none pb-0.5">
                개인 통계
              </h1>
            </div>
          </div>
          <div className="flex items-center shrink-0 space-x-2 sm:space-x-4">
            <AuthButton />
            <SettingsButton theme={theme} onThemeChange={setTheme} variant="classic" />
          </div>
        </motion.div>

        <div className="w-full max-w-2xl space-y-8 flex-grow flex flex-col pb-16">
          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
          ) : error ? (
            <div className="bg-destructive/15 text-destructive p-4 rounded-md text-center">
              {error}
            </div>
          ) : overview ? (
            <div className="space-y-10">
              <section className="space-y-4">
                <h2 className="flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-800 border-b pb-2">
                  요약
                  <StatsSummaryHelp />
                </h2>
                <StatsSummaryCards summary={overview.summary} />
              </section>
              
              <section className="space-y-4">
                <h2 className="text-lg sm:text-xl font-bold text-gray-800 border-b pb-2">최근 활동 기록</h2>
                <StatsCalendar calendar={overview.calendar} range={range} />
              </section>
            </div>
          ) : null}
        </div>
      </main>
      
    </div>
  );
}
