"use client";
// 임시 게스트로 플레이 중이라는 표시. 새로고침할 때까지 계속 보인다. classic·excel 게임 화면이 같이 쓴다
import { useSyncExternalStore } from "react";
import { isTempGuest, subscribeSessionStall } from "@/utils/sessionCheck";

export default function TempGuestNotice({ variant }: { variant: "classic" | "excel" }) {
  const tempGuest = useSyncExternalStore(subscribeSessionStall, isTempGuest, () => false);
  if (!tempGuest) return null;
  const style =
    variant === "classic"
      ? "w-full mb-3 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900"
      : "w-full bg-[#fff4ce] border-b border-[#d4d4d4] px-3 py-1 text-xs text-[#6b4f00]";
  return (
    <div role="status" aria-label="임시 게스트" className={style}>
      <span className="font-bold">게스트로 플레이 중</span> · 이번 플레이는 계정 기록에 남지 않아요. 새로고침하면 다시 로그인을 확인해요.
    </div>
  );
}
