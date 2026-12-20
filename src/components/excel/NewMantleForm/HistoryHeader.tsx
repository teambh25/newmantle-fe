import React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { HistorySort } from "@/utils/analytics";
import type { SortControl } from "@/hooks/useHistorySort";

export type { SortControl };

/** 엑셀 자동 필터 단추: 테두리 네모 안 ▾. 정렬된 열에도 화살표 붙은 모양 대신 이 기본 모양을 쓴다 */
function FilterButtonMark({ last }: { last: boolean }) {
  return (
    <span
      aria-hidden="true"
      // 마지막 열은 오른쪽 칸 선이 없어 끝에 붙이면 시트 가장자리에 닿아 보이므로 조금 안쪽에
      className={`absolute ${last ? "right-2" : "right-0.5"} top-1/2 -translate-y-1/2 flex h-[15px] w-[15px] items-center justify-center border border-[#ababab] bg-[#f8f9fa]`}
    >
      <svg viewBox="0 0 8 5" className="h-[5px] w-[8px] fill-[#444]">
        <path d="M0 0h8L4 5z" />
      </svg>
    </span>
  );
}

/**
 * 정렬을 바꾸는 머리줄 칸. 필터 단추는 정렬 중인 열에만, 칸 오른쪽 끝에 띄워(absolute) 글자가 가운데에서 밀리지 않게 한다.
 * 순위·유사도는 같은 순서라 둘 다 유사도순으로 바꾸고, 표시는 "유사도순"이라는 이름에 맞게 유사도 열에만(marked)
 */
function SortHead({
  label,
  tip,
  value,
  marked = true,
  last = false,
  control,
}: {
  label: string;
  /** 마우스를 올리면 보이는 말풍선. 순위는 유사도와 같은 정렬이라 유사도에만 */
  tip?: string;
  value: HistorySort;
  marked?: boolean;
  last?: boolean;
  control: SortControl;
}) {
  const active = control.sort === value;
  const button = (
    <button
      type="button"
      // 지금 정렬 기준인 열인지. 순위는 표시하지 않는 열이라 상태를 갖지 않는다
      aria-pressed={marked ? active : undefined}
      onClick={() => control.onSort(value)}
      // 전역 button 글자 크기(16px) 대신 머리줄 글자 크기를 따른다
      className="relative flex h-full w-full items-center justify-center text-[length:inherit] font-[inherit] outline-none hover:bg-[#e1dfdd] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#217346]"
    >
      {label}
      {marked && active && <FilterButtonMark last={last} />}
    </button>
  );
  return (
    <div className={`excel-cell no-padding ${last ? "border-r-0" : ""}`}>
      {tip ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent variant="excel" side="top" className="text-xs font-normal">
            {tip}
          </TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
    </div>
  );
}

/** excel 표 머리 행 */
export function HistoryHeader({ rowNumber, control }: { rowNumber: number; control: SortControl }) {
  return (
    <TooltipProvider delayDuration={300}>
      <div className="excel-row bg-[#f3f2f1] text-[#444] font-bold text-sm text-center border-b border-[#d4d4d4]">
        <div className="sheet-cell-header">{rowNumber}</div>
        {/* 기록순은 최근 시도가 위, 유사도순은 유사도가 높은 것이 위 */}
        <SortHead label="시도" tip="최신순" value="recent" control={control} />
        <div className="excel-cell justify-center">단어</div>
        <SortHead label="순위" value="rank" marked={false} control={control} />
        <SortHead label="유사도" tip="유사도순" value="rank" last control={control} />
      </div>
    </TooltipProvider>
  );
}
