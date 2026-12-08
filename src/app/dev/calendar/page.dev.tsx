"use client";
// 개발 전용: 로그인·실제 기록 없이 통계 캘린더의 모든 단계와 말풍선 유무를 본다
import { useEffect, useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import type { CalendarEntry, CalendarStatus } from "@/types/stats";
import { calendarRange } from "@/utils/statsCalendar";
import { StatsCalendar } from "@/components/stats/StatsCalendar";

// 통계 기능이 시작된 날. 그 전은 실제로도 모두 빈칸이다
const STATS_START = "2026-04-06";
const CYCLE: (CalendarStatus | null)[] = [
  "SUCCESS_WITHOUT_HINT", null, "FAIL", "SUCCESS_WITH_HINT", "SUCCESS_WITHOUT_HINT",
  "SUCCESS_WITH_HINT", null, "FAIL", "SUCCESS_WITHOUT_HINT", null, "SUCCESS_WITH_HINT",
];

/** 오늘을 뺀 범위에 단계가 고루 섞인 가짜 기록. 오늘에서 3·12일 전은 장애일 */
function fakeCalendar(): CalendarEntry[] {
  const { weeks, endDate } = calendarRange();
  const outages = new Set([3, 12].map((n) => format(addDays(parseISO(endDate), -n), "yyyy-MM-dd")));
  return weeks
    .flat()
    .filter((d) => d >= STATS_START && d < endDate)
    .flatMap((date, i): CalendarEntry[] => {
      if (outages.has(date)) return [{ date, status: "OUTAGE" }];
      const status = CYCLE[(i * 7) % CYCLE.length];
      return status ? [{ date, status }] : [];
    });
}

export default function DevCalendarPage() {
  // 실제 통계 페이지처럼 캘린더를 브라우저에서 처음 그린다. 서버 HTML에 넣으면 스크롤이 왼쪽에서 시작했다가 넘어간다
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const calendar = fakeCalendar();
  const range = calendarRange();
  const today = range.endDate;
  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 p-4 sm:p-6 md:p-8">
      <section className="space-y-2" data-scene="no-record">
        <h2 className="text-sm font-semibold text-gray-600">오늘 기록 없음</h2>
        <StatsCalendar calendar={calendar} range={range} />
      </section>
      <section className="space-y-2" data-scene="played">
        <h2 className="text-sm font-semibold text-gray-600">오늘 기록 있음 (힌트 없이 정답)</h2>
        <StatsCalendar calendar={[...calendar, { date: today, status: "SUCCESS_WITHOUT_HINT" }]} range={range} />
      </section>
    </main>
  );
}
