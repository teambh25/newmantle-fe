import React, { useRef } from "react";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

/**
 * 입력창 왼쪽 바깥 정보 아이콘. 마우스를 올리면 키보드 이동을 알려 준다.
 * 마우스 기기에서만 보인다 (터치 기기는 Tab을 쓰지 않는다).
 * 버튼이 아니라 Tab 순서에 없다: 입력창 → 힌트 → 포기 흐름을 끊지 않는다
 */
export const KeyboardTip: React.FC = () => {
  const triggerRef = useRef<HTMLSpanElement>(null);
  return (
    // 입력창 묶음 바깥에 띄워서 입력창 가운데 정렬을 건드리지 않는다
    <div className="absolute right-full mr-2 hidden items-center [@media(pointer:fine)]:flex">
      <TooltipProvider delayDuration={0}>
        <Tooltip>
          {/* 누를 것이 아니라 올리면 보이는 안내라 버튼으로 두지 않는다: 손가락 커서가 없고, 눌러도 말풍선이 닫히거나 입력창 커서가 빠지지 않는다 */}
          <TooltipTrigger asChild onClick={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
            <span
              ref={triggerRef}
              role="img"
              aria-label="키보드 이동 안내"
              className="inline-flex text-gray-400 hover:text-gray-600 dark:text-zinc-450 dark:hover:text-zinc-400"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
            </span>
          </TooltipTrigger>
          <TooltipContent
            side="top"
            align="start"
            // 아이콘을 누르는 것도 말풍선 바깥 누르기로 쳐서 닫히므로 막는다
            onPointerDownOutside={(e) => {
              if (triggerRef.current?.contains(e.target as Node)) e.preventDefault();
            }}
            className="text-xs font-normal leading-relaxed whitespace-nowrap"
          >
            <p className="mb-1 font-semibold">단축키 설명</p>
            <p>Tab: 입력창 ↔ 기록 표</p>
            <p>Shift+Tab: 입력창 → 힌트 → 포기</p>
            <p>Enter·Space: 힌트·포기 누르기</p>
            <p>Esc: 입력창으로 (입력창에서는 지우기)</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
};
