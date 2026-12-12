import React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * 수식 입력줄 fx. 엑셀에서 fx에 마우스를 올리면 툴팁이 뜨듯, 키보드로 힌트·포기를 누르고 입력창으로 돌아오는 법을 알려 준다.
 * 이동은 브라우저 기본 Tab 순서 그대로다. Tab 순서에서는 뺀다
 */
export const KeyboardTip: React.FC = () => (
  <TooltipProvider delayDuration={0}>
    <Tooltip>
      <TooltipTrigger
        type="button"
        tabIndex={-1}
        aria-label="키보드 이동 안내"
        className="px-2 h-6 text-[#444] font-serif italic font-bold text-base hover:bg-gray-200"
      >
        fx
      </TooltipTrigger>
      <TooltipContent side="bottom" align="start" className="text-xs font-normal leading-relaxed whitespace-nowrap">
        <p>Tab: 입력창 → 힌트 → 포기</p>
        <p>Shift+Tab: 거꾸로</p>
        <p>Space: 힌트·포기 누르기</p>
        <p>Esc: 어디서든 입력창으로</p>
        <p>Esc(입력창에서): 지우기</p>
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
);
