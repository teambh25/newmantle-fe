import React from "react";
import { Button } from "@/components/ui/button";
import { Lightbulb } from "lucide-react";

interface HintButtonProps {
  onHintRequest: () => void;
  disabled: boolean;
}

// 모바일에선 툴팁이 안 떠서 아이콘 + 글씨로 보여준다 (아이콘으로 두 버튼 구분). 테두리 없는 연한 회색 바탕으로 입력칸 글씨와 구분
const HintButton: React.FC<HintButtonProps> = ({ onHintRequest, disabled }) => {
  return (
    <Button
      type="button"
      onClick={onHintRequest}
      disabled={disabled}
      aria-label="힌트"
      variant="ghost"
      size="sm"
      className="h-7 px-1.5 sm:px-2 gap-0.5 sm:gap-1 rounded-md bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs sm:text-[13px] text-gray-900 dark:text-zinc-200"
    >
      <Lightbulb className="w-3.5 h-3.5" />
      힌트
    </Button>
  );
};

export default HintButton;
