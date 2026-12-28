"use client";
// 결과창 통계. 다른 사람이 끝낼 때마다 바뀌므로 결과창을 열 때마다 새로 받는다
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchDailyResult } from "@/utils/api";
import { isGuestLinkPending, isGuestLinkRunning, onGuestLinkSettled } from "@/hooks/useGuestLink";
import type { Viewer } from "@/hooks/useAuthUser";
import type { DailyResult } from "@/types/stats";

interface DailyResultOptions {
  gameDate: string;
  viewer: Viewer;
  /** 로그인한 회원 id. 회원이 아니면 null */
  userId: string | null;
}

export function useDailyResult({ gameDate, viewer, userId }: DailyResultOptions) {
  // 다른 탭에서 로그아웃하거나 계정을 바꿔도 이전 사용자의 순번을 보이지 않게 사용자까지 구분한다
  const key = gameDate && viewer !== "loading" ? `${gameDate}|${viewer}|${userId ?? ""}` : null;
  const [stored, setStored] = useState<{ key: string; data: DailyResult } | null>(null);
  const [loading, setLoading] = useState(false);
  // 통계를 기다리는 중인지. 그 사이 사용자를 알게 되거나 바뀌면 그 사용자로 다시 조회한다
  const wantedRef = useRef(false);
  const latestRef = useRef(0);

  const request = useCallback(() => {
    if (!wantedRef.current || !key) return;
    const id = ++latestRef.current;
    // 게스트 때 푼 기록은 합치기가 끝나야 회원 것으로 조회된다.
    // 게스트는 기다리지 않는다: 로그인하려다 그만두면 합칠 기록 표시가 남아 끝나지 않는다
    if (viewer === "member" && isGuestLinkPending()) {
      // 합치기에 실패했으면 이번 방문에는 받을 수 없다
      if (!isGuestLinkRunning()) setLoading(false);
      return;
    }
    fetchDailyResult(gameDate)
      .then((data) => {
        if (id === latestRef.current) setStored({ key, data });
      })
      .catch(() => {
        // 직전 값이 있으면 그대로, 없으면 통계 자리만 뺀다
      })
      .finally(() => {
        if (id !== latestRef.current) return;
        wantedRef.current = false;
        setLoading(false);
      });
  }, [key, gameDate, viewer]);

  useEffect(request, [request]);
  useEffect(
    () =>
      onGuestLinkSettled(() => {
        // 회원만 합치기를 기다렸다
        if (viewer === "member") request();
      }),
    [request, viewer],
  );

  const load = useCallback(() => {
    wantedRef.current = true;
    setLoading(true);
    request();
  }, [request]);

  return { data: stored && stored.key === key ? stored.data : null, loading, load };
}
