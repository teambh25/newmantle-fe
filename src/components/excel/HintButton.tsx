import React from "react";
import { Lightbulb } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface HintButtonProps {
  onHintRequest: () => void;
  disabled: boolean;
}

const HintButton: React.FC<HintButtonProps> = ({ onHintRequest, disabled }) => {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span>
            <button
              type="button"
              // 누를 때 버튼이 포커스를 가져가지 않게: 입력 중이면 커서·모바일 키보드가 그대로 남는다
              onMouseDown={(e) => e.preventDefault()}
              onClick={onHintRequest}
              disabled={disabled}
              aria-label="힌트"
              className="flex items-center justify-center w-7 h-7 hover:bg-yellow-50 text-yellow-600 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
            >
              <Lightbulb size={18} />
            </button>
          </span>
        </TooltipTrigger>
        <TooltipContent variant="excel">
          <p className="text-xs">Get Hint</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default HintButton;
