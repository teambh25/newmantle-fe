"use client";
// 결과창 통계. 다른 사람이 끝낼 때마다 바뀌므로 결과창을 열 때마다 새로 받는다
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDailyResult } from "@/utils/api";
import { isGuestLinkPending, onGuestLinkSettled } from "@/hooks/useGuestLink";
import type { DailyResult } from "@/types/stats";

/** loading: 로그인 확인 중, unknown: 로그인 장애로 회원인지 모름(게임은 게스트로 나간다) */
export type Viewer = "loading" | "unknown" | "guest" | "member";

interface DailyResultOptions {
  gameDate: string;
  viewer: Viewer;
}

export function useDailyResult({ gameDate, viewer }: DailyResultOptions) {
  const [stored, setStored] = useState<{ date: string; data: DailyResult } | null>(null);
  const [loading, setLoading] = useState(false);
  // 누구인지 모르거나 게스트 기록을 합치는 중이면 그 뒤로 미룬 조회
  const wantedRef = useRef(false);
  const latestRef = useRef(0);

  const request = useCallback(() => {
    if (!wantedRef.current || !gameDate || viewer === "loading") return;
    // 게스트 때 푼 기록은 합치기가 끝나야 회원 것으로 조회된다.
    // 게스트는 기다리지 않는다: 로그인하려다 그만두면 합칠 기록 표시가 남아 끝나지 않는다
    if (viewer === "member" && isGuestLinkPending()) return;
    wantedRef.current = false;
    const id = ++latestRef.current;
    fetchDailyResult(gameDate)
      .then((data) => {
        if (id === latestRef.current) setStored({ date: gameDate, data });
      })
      .catch(() => {
        // 직전 값이 있으면 그대로, 없으면 통계 자리만 뺀다
      })
      .finally(() => {
        if (id === latestRef.current) setLoading(false);
      });
  }, [gameDate, viewer]);

  useEffect(request, [request]);
  useEffect(
    () =>
      onGuestLinkSettled(() => {
        request();
        // 합치기에 실패하면 이번 방문에는 받을 수 없다
        if (wantedRef.current && viewer !== "loading") setLoading(false);
      }),
    [request, viewer],
  );

  const load = useCallback(() => {
    wantedRef.current = true;
    setLoading(true);
    request();
  }, [request]);

  return { data: stored?.date === gameDate ? stored.data : null, loading, load };
}
