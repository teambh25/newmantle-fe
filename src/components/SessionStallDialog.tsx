"use client";
// 게임 요청 전 로그인 확인이 멈췄을 때 회원에게 묻는 창. classic·excel 게임 화면이 같이 쓴다
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { chooseOnSessionStall, isSessionStalled, subscribeSessionStall } from "@/utils/sessionCheck";

export default function SessionStallDialog() {
  const open = useSyncExternalStore(subscribeSessionStall, isSessionStalled, () => false);
  return (
    // 고르지 않고 닫으면(X·바깥·ESC) 이번 요청은 실패로 끝난다. 다시 내면 처음부터 확인한다
    <Dialog open={open} onOpenChange={(next) => !next && chooseOnSessionStall("cancel")}>
      <DialogContent role="alertdialog" className="max-w-sm sm:rounded-xl">
        <DialogHeader>
          <DialogTitle>로그인이 원활하지 않아요</DialogTitle>
          {/* 문장마다 줄을 나누고, 한국어는 단어 중간에서 끊지 않는다 */}
          <DialogDescription className="break-keep space-y-1">
            <span className="block">잠시 후 다시 시도해 주세요.</span>
            <span className="block">계속 문제가 발생한다면 게스트로 플레이할 수 있어요.</span>
            <span className="block">단, 게스트 플레이 기록은 계정에 저장되지 않아요.</span>
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button onClick={() => chooseOnSessionStall("retry")}>다시 시도</Button>
          <Button variant="outline" onClick={() => chooseOnSessionStall("guest")}>
            기록 없이 게스트로 계속
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
