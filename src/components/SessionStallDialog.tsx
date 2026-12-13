"use client";
// 게임 요청 전 로그인 확인이 멈췄을 때 회원에게 묻는 창. classic·excel 게임 화면이 같이 쓴다
import { useSyncExternalStore } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  EXCEL_DIALOG_CLASS,
  ExcelMessageBody,
  ExcelTitleBar,
  excelButton,
  excelDefaultButton,
  excelDescriptionClass,
  excelTitleClass,
} from "@/components/excel/messageBox";
import { chooseOnSessionStall, isSessionStalled, subscribeSessionStall } from "@/utils/sessionCheck";

const TITLE = "로그인이 원활하지 않아요";
const DESCRIPTION = (
  <>
    잠시 후 다시 시도해 주세요. 계속 문제가 발생하면 기록 없이 게스트로 <span className="whitespace-nowrap">플레이할 수 있어요.</span>
  </>
);

export default function SessionStallDialog({ variant = "classic" }: { variant?: "classic" | "excel" }) {
  const open = useSyncExternalStore(subscribeSessionStall, isSessionStalled, () => false);
  return (
    // 고르지 않고 닫으면(X·바깥·ESC) 이번 요청은 실패로 끝난다. 다시 내면 처음부터 확인한다
    <Dialog open={open} onOpenChange={(next) => !next && chooseOnSessionStall("cancel")}>
      {variant === "excel" ? (
        <DialogContent role="alertdialog" className={EXCEL_DIALOG_CLASS}>
          <ExcelTitleBar />
          <ExcelMessageBody
            icon={<TriangleAlert className="h-8 w-8 text-amber-500" />}
            text={
              <>
                <DialogTitle className={excelTitleClass}>{TITLE}</DialogTitle>
                <DialogDescription className={excelDescriptionClass}>{DESCRIPTION}</DialogDescription>
              </>
            }
            // 엑셀 창처럼 기본 선택(다시 시도)이 왼쪽
            buttons={
              <>
                <button onClick={() => chooseOnSessionStall("retry")} className={excelDefaultButton}>
                  다시 시도
                </button>
                <button onClick={() => chooseOnSessionStall("guest")} className={excelButton}>
                  기록 없이 플레이
                </button>
              </>
            }
          />
        </DialogContent>
      ) : (
        <DialogContent role="alertdialog" className="max-w-md">
          <DialogHeader>
            <DialogTitle>{TITLE}</DialogTitle>
            <DialogDescription>{DESCRIPTION}</DialogDescription>
          </DialogHeader>
          {/* 둘 중 하나를 고르는 창: PC는 오른쪽에 나란히, 모바일은 세로로 쌓고 "다시 시도"를 위에 */}
          <DialogFooter>
            <Button variant="outline" onClick={() => chooseOnSessionStall("guest")}>
              기록 없이 플레이
            </Button>
            <Button onClick={() => chooseOnSessionStall("retry")}>다시 시도</Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
