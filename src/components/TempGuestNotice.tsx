"use client";
// 임시 게스트 띠. 페이지 맨 위에 새로고침할 때까지 계속 보인다 (docs/specs/auth-outage-guest Dec-17, Dec-25)
// 플레이 중에는 회색으로 게스트 모드임을, 로그인이 돌아오면 파란색으로 새로고침을 안내한다
// 아래쪽은 입력하다 보면 모바일 키보드·목록에 가려서 위에 둔다
import { useSyncExternalStore } from "react";
import { isLoginAvailable, isTempGuest, subscribeSessionStall } from "@/utils/sessionCheck";

const BAR = "w-full shrink-0 text-white text-xs text-center break-keep px-4 py-1.5";

export default function TempGuestNotice() {
  const tempGuest = useSyncExternalStore(subscribeSessionStall, isTempGuest, () => false);
  const loginAvailable = useSyncExternalStore(subscribeSessionStall, isLoginAvailable, () => false);
  if (!tempGuest) return null;
  if (loginAvailable) {
    return (
      <div role="status" aria-label="로그인 가능" className={`${BAR} bg-blue-600`}>
        로그인 가능합니다. 새로고침해 주세요.
      </div>
    );
  }
  return (
    <div role="status" aria-label="임시 게스트" className={`${BAR} bg-gray-600`}>
      게스트 모드입니다 · 플레이 기록은 계정에 저장되지 않아요
    </div>
  );
}
