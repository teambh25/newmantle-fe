"use client";

import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { CalendarEntry, CalendarStatus } from "@/types/stats";
import type { CalendarRange } from "@/utils/statsCalendar";
import { cn } from "@/lib/utils";
import { useIsMobileWidth } from "@/hooks/useMediaQuery";
import { TooltipPortal } from "@radix-ui/react-tooltip";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface StatsCalendarProps {
  calendar: CalendarEntry[];
  /** 조회에 쓴 범위. 캘린더가 스스로 오늘을 다시 구하면 자정을 넘긴 뒤 다시 그릴 때 데이터와 어긋난다 */
  range: CalendarRange;
  /** 켜면 도전한 날을 기록 없음 색으로 보여 정답인 날만 눈에 띄게 한다 */
  answersOnly?: boolean;
}

type Level = "NONE" | CalendarStatus;

// 장애일은 단계가 아니라서 색 대신 빗금으로 구분한다. 다크 값을 붙이려고 인라인 style 대신 클래스로 둔다
const OUTAGE_CLASS =
  "[background-image:repeating-linear-gradient(135deg,#4b5563_0_1.25px,#e5e7eb_1.25px_3.5px)] dark:[background-image:repeating-linear-gradient(135deg,#a1a1aa_0_1.25px,#27272a_1.25px_3.5px)]";

// 범례 순서: 회색 계열(기록 없음, 휴식일) 뒤로 도전부터 파랑이 고르게 진해지고, 가장 진한 칸이 브랜드 색(blue-600)이다.
// 다크는 어두운 바탕에서 밝을수록 눈에 띄어서 파랑 순서를 뒤집는다
const LEVELS: { level: Level; label: string; className: string }[] = [
  { level: "NONE", label: "기록 없음", className: "bg-gray-200 dark:bg-zinc-800" },
  { level: "OUTAGE", label: "휴식일", className: OUTAGE_CLASS },
  { level: "FAIL", label: "도전", className: "bg-blue-200 dark:bg-blue-900" },
  { level: "SUCCESS_WITH_HINT", label: "정답", className: "bg-blue-400 dark:bg-blue-700" },
  { level: "SUCCESS_WITHOUT_HINT", label: "노힌트 정답", className: "bg-blue-600 dark:bg-blue-400" },
];
const LEVEL_BY_KEY = new Map(LEVELS.map((l) => [l.level, l]));

const WEEKDAY_LABELS = ["", "월", "", "수", "", "금", ""];

// 한 화면에 PC는 6개월(26주), 모바일은 칸을 손가락으로 누를 수 있게 3개월(13주)씩 보여 주고 이전·다음 버튼으로 오간다
const PC_PAGE_WEEKS = 26;
const MOBILE_PAGE_WEEKS = 13;


/**
 * 그 달 날짜로만 찬 첫 주(그 달 첫 일요일이 시작하는 열)에 월 이름을 붙여, 이름 아래가 모두 그 달이 되게 한다.
 * 이름은 두 열 폭이 필요해서 마지막 열이면 그리드 밖으로 나가므로 붙이지 않는다
 */
function monthLabel(weeks: string[][], i: number): string | null {
  if (i > weeks.length - 2) return null;
  const startsMonth = (week: string[]) => Number(week[0].slice(8, 10)) <= 7;
  const label = `${Number(weeks[i][0].slice(5, 7))}월`;
  if (startsMonth(weeks[i])) return label;
  // 화면이 달 중간에서 시작하면 그 달 첫 주가 화면 밖이라 이름이 빠진다. 첫 열이 한 달 날짜로만 차 있고
  // 다음 두 열에 이름이 없을 때는 첫 열에도 붙인다. "12월"은 모바일 두 열 폭보다 넓어 두 열을 비운다
  const sameMonth = weeks[i][0].slice(0, 7) === weeks[i][6]?.slice(0, 7);
  if (i === 0 && sameMonth && !weeks.slice(1, 3).some(startsMonth)) return label;
  return null;
}

const Cell = ({ level, className }: { level: Level; className?: string }) => {
  const meta = LEVEL_BY_KEY.get(level)!;
  return (
    <div
      data-level={level}
      className={cn("aspect-square w-full rounded-[3px]", meta.className, className)}
    />
  );
};

/** 카드 기준 오늘 칸의 위치. 오늘 칸이 화면에 없으면 null */
type BubbleAnchor = { top: number; right: number } | null;

export const StatsCalendar: React.FC<StatsCalendarProps> = ({ calendar, range, answersOnly = false }) => {
  const { today } = range;
  // 0이 오늘이 든 최근 6개월, 1이 그 앞 6개월
  const pageWeeks = useIsMobileWidth() ? MOBILE_PAGE_WEEKS : PC_PAGE_WEEKS;
  // 화면 단위가 바뀌면(창 폭이 PC↔모바일을 넘나들면) 처음 화면으로 돌아간다
  const [paging, setPaging] = useState({ pageWeeks, page: 0 });
  const page = paging.pageWeeks === pageWeeks ? paging.page : 0;
  const setPage = (next: number) => setPaging({ pageWeeks, page: next });
  // 열린 툴팁의 날짜. Radix 툴팁은 터치를 무시하고 클릭하면 닫아서, 누르면 열리게 직접 관리한다.
  // StatsSummaryHelp와 같은 처리다. 다른 곳에 한 번 더 필요해지면 공통 훅으로 뽑는다
  const [openDate, setOpenDate] = useState<string | null>(null);
  // click 이벤트만으로는 터치인지 알 수 없는 브라우저가 있어 직전 pointerdown의 종류를 기억한다
  const pointerTypeRef = useRef("");
  // 터치는 클릭 전에 Radix가 먼저 닫을 수 있어, 누르기 시작할 때 열려 있었는지로 열고 닫기를 정한다
  const wasOpenRef = useRef(false);
  const lastPage = Math.ceil(range.weeks.length / pageWeeks) - 1;
  const end = range.weeks.length - page * pageWeeks;
  const weeks = range.weeks.slice(Math.max(0, end - pageWeeks), end);
  const statusByDate = new Map(calendar.map((e) => [e.date, e.status]));
  const [dismissed, setDismissed] = useState(false);
  // 서버에 오늘 기록이 있으면(장애일 포함) 채울 칸이 없으므로 띄우지 않는다
  const showBubble = !statusByDate.has(today) && !dismissed;

  const cardRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<BubbleAnchor>(null);
  // 사용자가 직접 왼쪽으로 넘기기 전까지는 오른쪽 끝(오늘)에 붙여 둔다
  const pinnedRight = useRef(true);

  // 말풍선은 카드 높이를 바꾸지 않도록 스크롤 영역 밖에 두고, 오늘 칸 위치를 재서 붙인다
  const placeBubble = useCallback(() => {
    const card = cardRef.current?.getBoundingClientRect();
    const scroller = scrollRef.current?.getBoundingClientRect();
    const cell = todayRef.current?.getBoundingClientRect();
    if (!card || !scroller || !cell) return setAnchor(null);
    const visible = cell.left >= scroller.left - 1 && cell.right <= scroller.right + 1;
    const next = visible ? { top: cell.top - card.top, right: card.right - cell.right } : null;
    // 스크롤마다 불리므로, 위치가 그대로면 상태를 바꾸지 않아 그리드 전체가 다시 그려지지 않게 한다
    setAnchor((prev) => (prev && next && prev.top === next.top && prev.right === next.right ? prev : next));
  }, []);

  const onScroll = useCallback(() => {
    const el = scrollRef.current;
    if (el) pinnedRight.current = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    placeBubble();
  }, [placeBubble]);

  useLayoutEffect(() => {
    // 6개월이 다 들어가지 않는 아주 좁은 화면에서만 스크롤이 생긴다. 그때도 오늘이 있는 오른쪽 끝을 보여 주고,
    // 글꼴이 늦게 들어오거나 폭이 바뀌어 내용 폭이 달라져도 끝에 붙어 있게 크기가 바뀔 때마다 다시 맞춘다
    const el = scrollRef.current;
    const sync = () => {
      if (el && pinnedRight.current) el.scrollLeft = el.scrollWidth;
      placeBubble();
    };
    sync();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    if (el) {
      observer?.observe(el);
      if (el.firstElementChild) observer?.observe(el.firstElementChild);
    }
    return () => observer?.disconnect();
  }, [placeBubble, page, pageWeeks]);

  return (
    <div ref={cardRef} className="relative mx-auto w-fit max-w-full rounded-lg border bg-white dark:bg-card p-2.5 shadow-sm sm:p-4 excel-theme-border">
      {/* 칸 사이를 옮겨 다니는 툴팁이라 기다리지 않고, 툴팁 위로 지나가도 아래 칸으로 바로 바뀌게 한다 */}
      <TooltipProvider delayDuration={0} disableHoverableContent>
        <div ref={scrollRef} className="overflow-x-auto" onScroll={onScroll}>
          {/* 모바일 칸은 18px로, 360px 폰에 13주가 들어가는 크기다. 그보다 좁은 폰에서만 가로 스크롤 대신 칸이 줄어든다.
              손가락으로 누르므로 PC(16px 고정)보다 크다. 카드는 칸에 맞춰 줄어든다.
              아래 여백은 오늘 테두리가, 오른쪽 여백은 끝에서 두 번째 열의 월 이름이 잘리지 않게 둔다 */}
          <div
            className="grid gap-[3px] pb-0.5 pr-1 [grid-template-columns:20px_repeat(var(--weeks),minmax(0,18px))] sm:w-max sm:gap-1 sm:pr-2 sm:[grid-template-columns:24px_repeat(var(--weeks),16px)]"
            style={{ "--weeks": weeks.length } as React.CSSProperties}
          >
            {/* 월 라벨 줄 */}
            <div className="sticky left-0 z-10 bg-white dark:bg-card" />
            {weeks.map((week, i) => (
              <div key={`m-${week[0]}`} className="relative h-5">
                <span className="absolute left-0 top-0 whitespace-nowrap text-xs leading-5 text-gray-700 dark:text-zinc-250 sm:text-sm">
                  {monthLabel(weeks, i)}
                </span>
              </div>
            ))}

            {/* 요일 줄: 일요일부터 토요일까지 */}
            {WEEKDAY_LABELS.map((weekday, row) => (
              <React.Fragment key={`r-${row}`}>
                {/* 글자가 칸보다 커서, 줄 높이를 늘리지 않게 칸 가운데에 겹쳐 띄운다 */}
                <div className="sticky left-0 z-10 bg-white dark:bg-card">
                  <span className="absolute right-1 top-1/2 -translate-y-1/2 text-xs leading-none text-gray-700 dark:text-zinc-250 sm:right-2 sm:text-sm">
                    {weekday}
                  </span>
                </div>
                {weeks.map((week) => {
                  const date = week[row];
                  // 오늘 뒤의 날은 칸을 그리지 않는다
                  if (!date) return <div key={`e-${week[0]}-${row}`} />;
                  const level: Level = statusByDate.get(date) ?? "NONE";
                  // 칸 색만 바꾸고 툴팁은 원래 단계를 보여 준다. 그날 도전한 사실은 숨기지 않는다
                  const shown: Level = answersOnly && level === "FAIL" ? "NONE" : level;
                  const isToday = date === today;
                  return (
                    <Tooltip
                      key={date}
                      open={openDate === date}
                      onOpenChange={(open) => setOpenDate((cur) => (open ? date : cur === date ? null : cur))}
                    >
                      <TooltipTrigger
                        asChild
                        onPointerDown={(e) => {
                          // Radix가 누르는 순간 닫지 않게 막는다
                          e.preventDefault();
                          pointerTypeRef.current = e.pointerType;
                          wasOpenRef.current = openDate === date;
                        }}
                        onClick={(e) => {
                          // 기본 동작(클릭하면 닫기)을 막는다. PC는 마우스를 올리면 이미 떠서 클릭에 줄 일이 없다
                          e.preventDefault();
                          if (pointerTypeRef.current !== "touch") return;
                          setOpenDate(wasOpenRef.current ? null : date);
                        }}
                      >
                        <div ref={isToday ? todayRef : undefined} data-date={date}>
                          <Cell
                            level={shown}
                            className={isToday && showBubble ? "ring-1 ring-gray-900 ring-offset-1 dark:ring-zinc-250 dark:ring-offset-zinc-900" : undefined}
                          />
                        </div>
                      </TooltipTrigger>
                      {/* 스크롤 영역에 잘리거나 위치 기준이 바뀌지 않게 body로 뺀다 */}
                      <TooltipPortal>
                        <TooltipContent
                          // 오늘 말풍선과 같은 색
                          className="pointer-events-none !animate-none border-gray-900 bg-gray-900 px-2 py-1 text-[13px] text-white dark:border-zinc-250 dark:bg-zinc-250 dark:text-zinc-900"
                          // 자기 칸을 누른 것은 바깥 누름으로 닫지 않는다. 열고 닫기는 칸의 클릭이 정한다
                          onPointerDownOutside={(e) => {
                            if ((e.target as Element).closest?.("[data-date]")?.getAttribute("data-date") === date) e.preventDefault();
                          }}
                        >
                          {date} {LEVEL_BY_KEY.get(level)!.label}
                        </TooltipContent>
                      </TooltipPortal>
                    </Tooltip>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </TooltipProvider>

      {showBubble && anchor && (
        <div
          className="absolute z-20 -translate-y-full rounded-md bg-gray-900 text-[13px] font-medium text-white shadow-md after:absolute after:right-[6px] after:top-full after:border-4 after:border-transparent after:border-t-gray-900 dark:bg-zinc-250 dark:text-zinc-900 dark:after:border-t-zinc-250"
          style={{ top: anchor.top - 6, right: anchor.right - 4 }}
        >
          <Link href="/" className="block whitespace-nowrap px-2.5 py-1 hover:underline">
            오늘 칸을 채워보세요
          </Link>
          {/* 오늘 게임으로 가는 게 목적이라, 닫기는 구석에 작게 두어 문구보다 덜 눈에 띄게 한다 */}
          <button
            type="button"
            aria-label="말풍선 닫기"
            onClick={() => setDismissed(true)}
            className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white bg-gray-500 text-white hover:bg-gray-700 dark:border-zinc-900"
          >
            <X className="h-2 w-2" strokeWidth={3} />
          </button>
        </div>
      )}

      {/* 아래 줄: 이전·다음 버튼은 왼쪽(위쪽 오른편은 오늘 칸 말풍선 자리), 범례는 PC에서만 가운데.
          모바일은 폭이 좁아 범례가 두 줄로 늘어나서 빼고, 칸을 눌러 툴팁으로 이름을 본다 */}
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-x-3">
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="이전 기간"
            disabled={page >= lastPage}
            onClick={() => setPage(page + 1)}
            className="flex h-6 w-6 items-center justify-center rounded border text-gray-600 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="다음 기간"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
            className="flex h-6 w-6 items-center justify-center rounded border text-gray-600 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <ul className="hidden flex-wrap justify-center gap-x-3 gap-y-1 text-[13px] text-gray-600 dark:text-zinc-400 sm:flex">
          {LEVELS.map(({ level, label }) => (
            <li key={level} className={cn("flex items-center gap-1", answersOnly && level === "FAIL" && "opacity-40")}>
              <span className="w-3">
                <Cell level={level} />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
