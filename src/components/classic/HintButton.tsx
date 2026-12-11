import React from "react";
import { Button } from "@/components/ui/button";
import { Lightbulb } from "lucide-react";

interface HintButtonProps {
  onHintRequest: () => void;
  disabled: boolean;
}

// 모바일에선 툴팁이 안 떠서 아이콘 + 글씨로 보여준다 (아이콘으로 두 버튼 구분). 모바일에서만 작게 (docs/archive/ui/input/plan.md 1)
const HintButton: React.FC<HintButtonProps> = ({ onHintRequest, disabled }) => {
  return (
    <Button
      type="button"
      // 누를 때 버튼이 포커스를 가져가지 않게: 입력 중이면 커서·모바일 키보드가 그대로 남는다
      onMouseDown={(e) => e.preventDefault()}
      onClick={onHintRequest}
      disabled={disabled}
      aria-label="힌트"
      variant="ghost"
      size="sm"
      // Tab 포커스는 입력창·기록 표와 같은 1.5px 테두리 (기본 2px 링은 입력창 안에서 너무 두껍다)
      className="h-8 px-1.5 sm:px-2 gap-0.5 sm:gap-1 text-xs sm:text-sm text-gray-900 dark:text-zinc-200 focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline focus-visible:outline-[1.5px] focus-visible:-outline-offset-1 focus-visible:outline-gray-900 dark:focus-visible:outline-zinc-100"
    >
      <Lightbulb className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      힌트
    </Button>
  );
};

export default HintButton;
