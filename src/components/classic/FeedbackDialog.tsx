"use client";
import React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import SurveyForm from "@/components/classic/SurveyForm";
import type { FeedbackEntry } from "@/hooks/useFeedback";

// classic 피드백 창. 설정 메뉴와 결과의 피드백 보내기가 같은 창을 띄운다
export default function FeedbackDialog({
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
      <DialogContent mobileSheet className="max-w-md">
        <SurveyForm entry={entry} />
      </DialogContent>
    </Dialog>
  );
}
