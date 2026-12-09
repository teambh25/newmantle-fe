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
          <DialogTitle>로그인이 늦어지고 있어요</DialogTitle>
          <DialogDescription>
            일시적인 지연일 수 있어요. 먼저 다시 시도해 보고, 계속 안 되면 기록 없이 게스트로 계속해 주세요.
            게스트로 하면 이번 플레이는 계정 기록에 남지 않아요.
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
