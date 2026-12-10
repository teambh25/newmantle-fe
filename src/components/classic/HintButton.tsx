import React from "react";
import { Button } from "@/components/ui/button";
import { Lightbulb } from "lucide-react";

interface HintButtonProps {
  onHintRequest: () => void;
  disabled: boolean;
}

// 모바일에선 툴팁이 안 떠서 아이콘 + 글씨로 보여준다 (아이콘으로 두 버튼 구분). PC는 아이콘만
const HintButton: React.FC<HintButtonProps> = ({ onHintRequest, disabled }) => {
  return (
    <Button
      type="button"
      onClick={onHintRequest}
      disabled={disabled}
      aria-label="힌트"
      variant="ghost"
      size="sm"
      title="힌트"
      className="h-8 px-1.5 gap-0.5 sm:w-8 sm:px-0 text-xs text-gray-900 dark:text-zinc-200"
    >
      <Lightbulb className="w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]" />
      {/* PC는 아이콘만 (이름은 aria-label, 마우스를 올리면 title) */}
      <span className="sm:hidden">힌트</span>
    </Button>
  );
};

export default HintButton;
