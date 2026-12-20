import React, { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Flag, TriangleAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  EXCEL_DIALOG_CLASS,
  ExcelMessageBody,
  ExcelTitleBar,
  excelButton,
  excelDefaultButton,
  excelDescriptionClass,
  excelTitleClass,
} from "@/components/excel/messageBox";

interface GiveUpButtonProps {
  onGiveUp: () => void;
  disabled: boolean;
  onInitialConsonantHint: () => void;
  initialConsonantHintUsed: boolean;
  /** 확인 창 문구에 쓰는 엑셀 파일 이름 */
  fileName: string;
  /** 게임을 계속하는 쪽으로 창을 닫은 뒤 (입력창에 커서) */
  onReturnToGame?: () => void;
}

const GiveUpButton: React.FC<GiveUpButtonProps> = ({
  onGiveUp,
  disabled,
  onInitialConsonantHint,
  initialConsonantHintUsed,
  fileName,
  onReturnToGame,
}) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  // 계속 플레이 쪽 버튼을 기본 선택으로 둔다 (C-2).
  const continueButtonRef = useRef<HTMLButtonElement>(null);

  // 포기하면 게임이 끝나므로 창이 닫혀도 게임으로 돌려보내지 않는다
  const givingUpRef = useRef(false);

  const handleGiveUp = () => {
    givingUpRef.current = true;
    setDialogOpen(false);
    onGiveUp();
  };

  // 게임을 계속하는 쪽 버튼: 누르는 동작 안에서 창을 바로 닫고 게임으로 돌려보낸다 (iOS는 이때만 키보드를 올린다)
  const closeAndReturn = () => {
    flushSync(() => setDialogOpen(false));
    onReturnToGame?.();
  };

  const handleInitialConsonantHint = () => {
    closeAndReturn();
    onInitialConsonantHint();
  };

  return (
    <>
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <button
                type="button"
                onClick={() => setDialogOpen(true)}
                disabled={disabled}
                aria-label="포기"
                className="flex items-center justify-center w-7 h-7 hover:bg-red-50 text-red-600 disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              >
                <Flag size={18} />
              </button>
            </span>
          </TooltipTrigger>
          <TooltipContent variant="excel">
            <p className="text-xs">Give Up</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (open) givingUpRef.current = false;
          setDialogOpen(open);
        }}
      >
        <DialogContent
          className={EXCEL_DIALOG_CLASS}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            continueButtonRef.current?.focus();
          }}
          // ESC·X·바깥 누르기로 닫아도 포기 버튼이 아니라 게임으로 돌아간다
          onCloseAutoFocus={(e) => {
            if (givingUpRef.current || !onReturnToGame) return;
            e.preventDefault();
            onReturnToGame();
          }}
        >
          <ExcelTitleBar />
          <ExcelMessageBody
            icon={<TriangleAlert className="h-8 w-8 text-amber-500" />}
            text={
              <>
                <DialogTitle className={`${excelTitleClass} break-all`}>{fileName}을 포기하시겠습니까?</DialogTitle>
                {/* 포기 결과를 창에 명시 (docs/rules/hint-giveup.md C-2). 제목처럼 엑셀 창 말투(-습니다)로 맞춘다 */}
                <DialogDescription className={excelDescriptionClass}>
                  포기하면 정답이 공개됩니다. 이후에 입력한 단어는 오늘 기록에 반영되지 않습니다.
                </DialogDescription>
              </>
            }
            // 엑셀처럼 [계속 플레이 쪽] [포기하기] [취소] 순서, 취소는 맨 오른쪽 (docs/specs/excel-ui Dec-66)
            // 계속 플레이 쪽 버튼이 기본 선택 (C-2: 포기 쪽을 색으로 경고하지 않음)
            buttons={
              <>
                {!initialConsonantHintUsed && (
                  <button ref={continueButtonRef} onClick={handleInitialConsonantHint} className={excelDefaultButton}>
                    초성 힌트 받기
                  </button>
                )}
                <button onClick={handleGiveUp} className={excelButton}>
                  포기하기
                </button>
                <button
                  ref={initialConsonantHintUsed ? continueButtonRef : undefined}
                  onClick={closeAndReturn}
                  className={initialConsonantHintUsed ? excelDefaultButton : excelButton}
                >
                  취소
                </button>
              </>
            }
          />
        </DialogContent>
      </Dialog>
    </>
  );
};

export default GiveUpButton;
