import React, { useRef, useState } from "react";
import { CircleHelp } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/** 요약 제목 옆 "?". 카드 숫자의 계산 기준을 필요할 때만 보여 준다 */
export const StatsSummaryHelp: React.FC = () => {
  // Radix 툴팁은 터치를 무시하고 클릭하면 닫아서, 누르면 열리게 직접 관리한다.
  // StatsCalendar 칸 툴팁과 같은 처리다. 다른 곳에 한 번 더 필요해지면 공통 훅으로 뽑는다
  const [open, setOpen] = useState(false);
  // click 이벤트만으로는 터치인지 알 수 없는 브라우저가 있어 직전 pointerdown의 종류를 기억한다
  const pointerTypeRef = useRef("");
  // 터치는 클릭 전에 Radix가 먼저 닫을 수 있어, 누르기 시작할 때 열려 있었는지로 열고 닫기를 정한다
  const wasOpenRef = useRef(false);

  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          aria-label="요약 계산 기준"
          className="text-gray-400 hover:text-gray-600 dark:text-zinc-400 dark:hover:text-zinc-300"
          onPointerDown={(e) => {
            // Radix가 누르는 순간 닫지 않게 막는다
            e.preventDefault();
            pointerTypeRef.current = e.pointerType;
            wasOpenRef.current = open;
          }}
          onClick={(e) => {
            // 기본 동작(클릭하면 닫기)을 막는다. PC는 마우스를 올리면 이미 떠 있다
            e.preventDefault();
            if (pointerTypeRef.current !== "touch") return;
            setOpen(!wasOpenRef.current);
          }}
        >
          <CircleHelp className="h-4 w-4" />
        </TooltipTrigger>
        {/* 문장마다 한 줄. PC는 줄 안에서 접히지 않게 넓히고, 좁은 폰에서만 접힌다 */}
        <TooltipContent className="max-w-[calc(100vw-2rem)] text-xs font-normal leading-relaxed sm:max-w-none sm:whitespace-nowrap">
          <div>
            <p>평균 추측 횟수와 힌트 사용은 정답을 맞힌 날만 집계해요.</p>
            <p>성공률은 오늘 진행 중인 게임을 제외해요.</p>
            <p>휴식일은 모든 통계에서 제외해요.</p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
