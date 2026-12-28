'use client';

import { useEffect } from 'react';
import { LinkGuestStatsError, linkGuestStats } from '@/utils/api';
import { createClient } from '@/utils/supabase/client';
import { GUEST_ID_KEY } from '@/utils/guestId';
import { markStatsChanged } from '@/utils/statsCache';

/** 로그인 페이지가 남기는 "합칠 게스트 기록이 있다" 표시 */
export const PENDING_LINK_KEY = 'newmantle_pending_link';

// 합치기가 끝나야 서버 통계에 게스트 때 기록이 들어간다. 그 값을 쓰는 쪽(연속 일수)이 끝날 때까지 기다리게 알린다
let linking = false;
const settledListeners = new Set<() => void>();

/** 합칠 게스트 기록이 남아 있거나(로그인 직후, 지난 방문의 합치기 실패) 합치는 중인지 */
export function isGuestLinkPending(): boolean {
  if (linking) return true;
  try {
    return localStorage.getItem(PENDING_LINK_KEY) !== null;
  } catch {
    return false;
  }
}

/** 지금 합치는 중인지. 실패해 다음 방문을 기다리는 동안은 false라, 끝나기를 기다려도 되는지 알 수 있다 */
export function isGuestLinkRunning(): boolean {
  return linking;
}

/** 합치기 시도가 끝나면(성공·실패 모두) 부른다. 실패면 기록이 남아 있어 isGuestLinkPending()이 계속 true다. 구독을 푸는 함수를 돌려준다 */
export function onGuestLinkSettled(listener: () => void): () => void {
  settledListeners.add(listener);
  return () => {
    settledListeners.delete(listener);
  };
}

function settle() {
  linking = false;
  settledListeners.forEach((listener) => listener());
}

/** linked: 합침, retryLater: 다음 방문에 다시, rejected: 다시 보내도 같아 그만둔다 */
type LinkResult = 'linked' | 'retryLater' | 'rejected';

async function attemptLinkWithBackoff(guestId: string): Promise<LinkResult> {
  const delays = [1000, 2000, 4000];
  for (let i = 0; ; i++) {
    try {
      await linkGuestStats(guestId);
      return 'linked';
    } catch (error) {
      // 게스트 id 형식 오류는 같은 id로 다시 보내도 같다
      if (error instanceof LinkGuestStatsError && error.status === 422) return 'rejected';
      if (i === delays.length) return 'retryLater';
      await new Promise((resolve) => setTimeout(resolve, delays[i]));
    }
  }
}

async function hasSession(): Promise<boolean> {
  try {
    const { data: { session } } = await createClient().auth.getSession();
    return !!session;
  } catch {
    return false;
  }
}

async function linkPendingGuest(guestId: string): Promise<void> {
  // 합칠 계정은 요청의 로그인 세션이 정한다. 그 사이 로그아웃했으면 표시를 남겨 다음 로그인 방문에 합친다
  if (!(await hasSession())) return;
  const result = await attemptLinkWithBackoff(guestId);
  if (result === 'linked') markStatsChanged();
  // 실패하면 게스트 id와 표시를 남긴다. 지우면 이 기기가 id를 잊어 게스트 기록을 다시 합칠 수 없다
  if (result !== 'retryLater') {
    localStorage.removeItem(PENDING_LINK_KEY);
    localStorage.removeItem(GUEST_ID_KEY);
  }
}

export function useGuestLink() {
  useEffect(() => {
    // 이미 합치는 중이면 두 번 보내지 않는다 (StrictMode의 effect 두 번 실행, 다른 마운트)
    if (linking || !localStorage.getItem(PENDING_LINK_KEY)) return;

    const guestId = localStorage.getItem(GUEST_ID_KEY);
    if (!guestId) {
      localStorage.removeItem(PENDING_LINK_KEY);
      settle();
      return;
    }

    linking = true;
    linkPendingGuest(guestId).finally(settle);
  }, []);
}
