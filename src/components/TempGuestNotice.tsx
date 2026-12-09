"use client";
// 임시 게스트로 플레이 중이라는 표시. 페이지 맨 위 파란 띠로, 새로고침할 때까지 계속 보인다 (docs/specs/auth-outage-guest Dec-17, Dec-22)
// 아래쪽은 입력하다 보면 모바일 키보드·목록에 가려서 위에 둔다
import { useSyncExternalStore } from "react";
import { isTempGuest, subscribeSessionStall } from "@/utils/sessionCheck";

export default function TempGuestNotice() {
  const tempGuest = useSyncExternalStore(subscribeSessionStall, isTempGuest, () => false);
  if (!tempGuest) return null;
  return (
    <div role="status" aria-label="임시 게스트" className="w-full shrink-0 bg-blue-600 text-white text-xs text-center break-keep px-4 py-1.5">
      <span className="inline-block">게스트 모드입니다 · 플레이 기록은 계정에 저장되지 않아요.</span>{" "}
      <span className="inline-block">새로고침하면 다시 로그인을 확인해요.</span>
    </div>
  );
}
