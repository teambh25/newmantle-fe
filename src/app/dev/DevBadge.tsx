"use client";
// 개발 전용: 모든 화면 왼쪽 아래 DEV 표시 (누르면 /dev), 대기 중인 실패를 다음 요청 한 번에 적용 (docs/archive/ui/dev-page/plan.md 3·4)
// DevTools.tsx가 개발 서버에서만 불러온다. 배포 빌드에는 들어가지 않는다.
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import {
  DEV_FAULTS_EVENT,
  faultSummary,
  readFaults,
  readSessionStall,
  takeFault,
  writeFaults,
  writeSessionStall,
  type FaultTarget,
} from "./faults";

export default function DevBadge() {
  const pathname = usePathname();
  const [pending, setPending] = useState<FaultTarget[]>([]);
  const [sessionStall, setSessionStall] = useState(false);

  useEffect(() => {
    // 멈춰 둔 세션 확인. 끄면 이어서 끝낸다. 그대로 두면 앱의 로그인 재확인이 끝나지 않은 확인을 기다리느라 다시 확인하지 않는다
    const stalled: Array<() => void> = [];
    const sync = () => {
      setPending(readFaults());
      const stall = readSessionStall();
      setSessionStall(stall);
      if (!stall) stalled.splice(0).forEach((finish) => finish());
    };
    sync();
    window.addEventListener(DEV_FAULTS_EVENT, sync);
    window.addEventListener("storage", sync);

    const original = window.fetch;
    window.fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const next = takeFault(url, readFaults());
      if (!next) return original(input, init);
      writeFaults(next);
      console.info(`[dev] 실패 주입: ${url}`);
      return Promise.resolve(
        new Response(JSON.stringify({ detail: "Server error" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        })
      );
    };

    // 브라우저의 Supabase 클라이언트는 하나라서, 여기서 바꾸면 게임 요청의 세션 확인도 멈춘다
    const auth = createClient().auth;
    const originalGetSession = auth.getSession.bind(auth);
    auth.getSession = () => {
      if (!readSessionStall()) return originalGetSession();
      console.info("[dev] 세션 확인 멈춤");
      return new Promise((resolve) => stalled.push(() => resolve(originalGetSession())));
    };

    return () => {
      window.fetch = original;
      auth.getSession = originalGetSession;
      window.removeEventListener(DEV_FAULTS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (pathname === "/dev") return null;

  return (
    <div className="fixed bottom-3 left-3 z-[100] max-w-[calc(100vw-96px)] flex items-center gap-2 rounded-md bg-gray-900/90 text-white text-xs px-2.5 py-1.5 shadow-lg">
      <a href="/dev" className="font-bold text-amber-300 underline underline-offset-2 shrink-0">
        DEV
      </a>
      {sessionStall && (
        <>
          <span className="truncate">세션 확인 멈춤 중</span>
          <button type="button" onClick={() => writeSessionStall(false)} className="underline shrink-0">
            끄기
          </button>
        </>
      )}
      {pending.length > 0 && (
        <>
          <span className="truncate">다음 {faultSummary(pending)} 실패</span>
          <button type="button" onClick={() => writeFaults([])} className="underline shrink-0">
            취소
          </button>
        </>
      )}
    </div>
  );
}
