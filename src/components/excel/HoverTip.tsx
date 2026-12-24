"use client";
import React, { useRef } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

type HoverTipProps = Omit<React.HTMLAttributes<HTMLSpanElement>, "content"> & {
  /** 말풍선 내용 */
  content: React.ReactNode;
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  delayDuration?: number;
};

/**
 * 엑셀 툴팁처럼 마우스를 올리면 뜨는 말풍선. 장식 위에 다는 것이라 버튼이 아니고 Tab 순서에 없다.
 * 눌러도 말풍선이 닫히지 않고 입력창 커서가 빠지지 않는다
 */
export function HoverTip({ content, side = "bottom", align = "center", delayDuration = 0, children, ...rest }: HoverTipProps) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  return (
    <TooltipProvider delayDuration={delayDuration}>
      <Tooltip>
        <TooltipTrigger asChild onClick={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
          <span ref={triggerRef} {...rest}>
            {children}
          </span>
        </TooltipTrigger>
        <TooltipContent
          variant="excel"
          side={side}
          align={align}
          // 트리거를 누르는 것도 말풍선 바깥 누르기로 쳐서 닫히므로 막는다
          onPointerDownOutside={(e) => {
            if (triggerRef.current?.contains(e.target as Node)) e.preventDefault();
          }}
          className="text-xs font-normal leading-relaxed whitespace-nowrap"
        >
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
