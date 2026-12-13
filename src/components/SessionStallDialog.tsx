"use client";
// 게임 요청 전 로그인 확인이 멈췄을 때 회원에게 묻는 창. classic·excel 게임 화면이 같이 쓴다
import { useRef, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { chooseOnSessionStall, isSessionStalled, subscribeSessionStall } from "@/utils/sessionCheck";

export default function SessionStallDialog() {
  const open = useSyncExternalStore(subscribeSessionStall, isSessionStalled, () => false);
  const retryRef = useRef<HTMLButtonElement>(null);
  return (
    // 고르지 않고 닫으면(X·바깥·ESC) 이번 요청은 실패로 끝난다. 다시 내면 처음부터 확인한다
    <Dialog open={open} onOpenChange={(next) => !next && chooseOnSessionStall("cancel")}>
      <DialogContent
        role="alertdialog"
        className="max-w-md"
        // 화면 순서상 뒤에 있는 "다시 시도"에 처음 포커스를 둔다
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          retryRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>로그인이 원활하지 않아요</DialogTitle>
          <DialogDescription>
            잠시 후 다시 시도해 주세요. 계속 문제가 발생하면 기록 없이 게스트로 플레이할 수 있어요.
          </DialogDescription>
        </DialogHeader>
        {/* 둘 중 하나를 고르는 창: PC는 오른쪽에 나란히, 모바일은 세로로 쌓고 "다시 시도"를 위에 */}
        <DialogFooter className="gap-2 sm:gap-0 pt-2">
          <Button variant="outline" onClick={() => chooseOnSessionStall("guest")}>
            기록 없이 플레이
          </Button>
          <Button ref={retryRef} onClick={() => chooseOnSessionStall("retry")}>다시 시도</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
