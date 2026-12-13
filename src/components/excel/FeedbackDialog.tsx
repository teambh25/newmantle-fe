"use client";
import React from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { EXCEL_DIALOG_CLASS } from "@/components/excel/messageBox";
import SurveyForm from "@/components/excel/SurveyForm";
import type { FeedbackEntry } from "@/hooks/useFeedback";

// excel 피드백 창. 설정 메뉴와 결과의 의견 보내기가 같은 창을 띄운다
export default function ExcelFeedbackDialog({
  open,
  onOpenChange,
  entry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entry: FeedbackEntry;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent mobileSheet className={EXCEL_DIALOG_CLASS} aria-describedby={undefined}>
        {/* 시트 첫 행이 제목 역할. 스크린리더용 이름만 둔다 */}
        <DialogTitle className="sr-only">피드백</DialogTitle>
        <div className="w-full py-8 bg-white">
          <div className="border-y border-[#d4d4d4]">
            <SurveyForm entry={entry} startRow={1} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
