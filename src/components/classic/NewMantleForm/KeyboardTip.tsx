import React from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * 입력창 왼쪽 바깥 정보 아이콘. 마우스를 올리면 키보드 이동을 알려 준다.
 * 마우스 기기에서만 보인다 (터치 기기는 Tab을 쓰지 않는다).
 * Tab 순서에서 빼서 입력창 → 힌트 → 포기 흐름을 끊지 않는다
 */
export const KeyboardTip: React.FC = () => (
  // 입력창 묶음 바깥에 띄워서 입력창 가운데 정렬을 건드리지 않는다
  <div className="absolute right-full mr-2 hidden items-center [@media(pointer:fine)]:flex">
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger
          tabIndex={-1}
          aria-label="키보드 이동 안내"
          className="text-gray-400 hover:text-gray-600 dark:text-zinc-500 dark:hover:text-zinc-300"
        >
          <Info className="h-4 w-4" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent side="top" align="start" className="text-xs font-normal leading-relaxed whitespace-nowrap">
          <p>Tab: 입력창 ↔ 기록 표</p>
          <p>Shift+Tab: 입력창 → 힌트 → 포기</p>
          <p>Enter·Space: 힌트·포기 누르기</p>
          <p>Esc: 어디서든 입력창으로</p>
          <p>Esc(입력창에서): 지우기</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  </div>
);
