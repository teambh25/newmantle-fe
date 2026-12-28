import React, { useRef } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * 수식 입력줄 fx. 엑셀에서 fx에 마우스를 올리면 툴팁이 뜨듯, 키보드로 힌트·포기를 누르고 입력창으로 돌아오는 법을 알려 준다.
 * 이동은 브라우저 기본 Tab 순서 그대로다. 버튼이 아니라 Tab 순서에 없다
 */
export const KeyboardTip: React.FC = () => {
  const triggerRef = useRef<HTMLSpanElement>(null);
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        {/* 누를 것이 아니라 올리면 보이는 안내라 버튼으로 두지 않는다: 손가락 커서가 없고, 눌러도 말풍선이 닫히거나 입력창 커서가 빠지지 않는다 */}
        <TooltipTrigger asChild onClick={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
          <span
            ref={triggerRef}
            role="img"
            aria-label="키보드 이동 안내"
            className="inline-flex items-center px-2 h-6 text-[#444] font-serif italic font-bold text-base hover:bg-gray-200"
          >
            fx
          </span>
        </TooltipTrigger>
        <TooltipContent
          variant="excel"
          side="bottom"
          align="start"
          // fx를 누르는 것도 말풍선 바깥 누르기로 쳐서 닫히므로 막는다
          onPointerDownOutside={(e) => {
            if (triggerRef.current?.contains(e.target as Node)) e.preventDefault();
          }}
          className="text-xs font-normal leading-relaxed whitespace-nowrap"
        >
          <p>Tab: 입력창 → 힌트 → 포기</p>
          <p>Shift+Tab: 거꾸로</p>
          <p>Space: 힌트·포기 누르기</p>
          <p>Esc: 어디서든 입력창으로</p>
          <p>Esc(입력창에서): 지우기</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
