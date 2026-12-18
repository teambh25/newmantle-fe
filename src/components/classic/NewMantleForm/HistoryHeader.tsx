import React from "react";
import { TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { HistorySort } from "@/utils/analytics";
import { NUM_W, STAT_W } from "./WordTable";

export interface SortControl {
  sort: HistorySort;
  onSort: (next: HistorySort) => void;
}

/**
 * 정렬을 바꾸는 머리줄 칸. 정렬 중인 열에만 작은 삼각형을 붙인다.
 * 순위·유사도는 같은 순서라 둘 다 유사도순으로 바꾸고, 표시는 "유사도순"이라는 이름에 맞게 유사도 열에만(marked)
 * 삼각형은 글자 오른쪽 여백에 띄워(absolute) 글자가 밀리지 않게 한다: 아래 칸 숫자와 세로 줄이 맞는다.
 * 입력할 때마다 눈에 걸리지 않게 버튼처럼 보이지 않는 모양. 마우스를 올리면 글자가 진해지고 무슨 정렬인지 말풍선으로 알린다
 */
function SortHead({
  label,
  tip,
  value,
  ariaSort,
  marked = true,
  className,
  control,
  copy,
}: {
  label: string;
  /** 마우스를 올리면 보이는 말풍선. 순위는 유사도와 같은 정렬이라 말풍선을 유사도에만 둔다 */
  tip?: string;
  value: HistorySort;
  ariaSort: "ascending" | "descending";
  marked?: boolean;
  className: string;
  control: SortControl;
  copy: boolean;
}) {
  const active = marked && control.sort === value;
  const button = (
    <button
      type="button"
      // 겹쳐 띄운 사본(스크린 리더에서 숨김)은 Tab으로 닿지 않게
      tabIndex={copy ? -1 : undefined}
      onClick={() => control.onSort(value)}
      // 전역 button 글자 크기(16px) 대신 머리줄 글자 크기를 따른다
      className="h-full w-full px-1 text-[length:inherit] outline-none hover:text-gray-900 dark:hover:text-zinc-100 focus-visible:ring-[1.5px] focus-visible:ring-inset focus-visible:ring-gray-900 dark:focus-visible:ring-zinc-250"
    >
      <span className="relative">
        {label}
        {active && (
          <svg
            aria-hidden="true"
            viewBox="0 0 8 6"
            className="absolute left-full top-1/2 ml-0.5 h-[6px] w-[8px] -translate-y-1/2 fill-current opacity-60"
          >
            <path d="M0 0h8L4 6z" />
          </svg>
        )}
      </span>
    </button>
  );
  return (
    <TableHead className={`${className} p-0`} aria-sort={active ? ariaSort : undefined}>
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent side="top" className="text-xs font-normal">
            {tip}
          </TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
    </TableHead>
  );
}

/** 기록 표·상단바가 같이 쓰는 머리줄. copy: 화면 위에 겹쳐 띄운 사본 */
export default function HistoryHeader({ control, copy = false }: { control: SortControl; copy?: boolean }) {
  return (
    <TooltipProvider delayDuration={300}>
      <TableHeader>
        <TableRow>
          {/* 기록순은 최근 시도가 위, 유사도순은 유사도가 높은 것이 위 */}
          <SortHead label="시도" tip="최신순" value="recent" ariaSort="descending" className={`text-center ${NUM_W}`} control={control} copy={copy} />
          <TableHead className="text-center">단어</TableHead>
          <SortHead label="순위" value="rank" ariaSort="ascending" marked={false} className={`text-center ${STAT_W}`} control={control} copy={copy} />
          <SortHead label="유사도" tip="유사도순" value="rank" ariaSort="descending" className={`text-center ${STAT_W}`} control={control} copy={copy} />
        </TableRow>
      </TableHeader>
    </TooltipProvider>
  );
}
