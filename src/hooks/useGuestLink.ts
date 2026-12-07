'use client';

import { useEffect } from 'react';
import { linkGuestStats } from '@/utils/api';
import { markStatsChanged } from '@/utils/statsCache';

const PENDING_LINK_KEY = 'newmantle_pending_link';
const GUEST_ID_KEY = 'newmantle_guest_id';

// 합치기가 끝나야 서버 통계에 게스트 때 기록이 들어간다. 그 값을 쓰는 쪽(연속 일수)이 끝날 때까지 기다리게 알린다
let linking = false;
const settledListeners = new Set<() => void>();

/** 로그인 직후 합칠 게스트 기록이 남아 있거나 합치는 중인지 */
export function isGuestLinkPending(): boolean {
  if (linking) return true;
  try {
    return localStorage.getItem(PENDING_LINK_KEY) !== null;
  } catch {
    return false;
  }
}

/** 합치기가 끝나면(성공·실패 모두) 부른다. 구독을 푸는 함수를 돌려준다 */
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

async function attemptLinkWithBackoff(guestId: string): Promise<boolean> {
  const delays = [1000, 2000, 4000];
  for (let i = 0; i <= delays.length; i++) {
    try {
      await linkGuestStats(guestId);
      return true;
    } catch {
      if (i === delays.length) return false;
      await new Promise((resolve) => setTimeout(resolve, delays[i]));
    }
  }
  return false;
}

export function useGuestLink() {
  useEffect(() => {
    const pendingLink = localStorage.getItem(PENDING_LINK_KEY);
    if (!pendingLink) return;

    const guestId = localStorage.getItem(GUEST_ID_KEY);
    localStorage.removeItem(PENDING_LINK_KEY);
    if (!guestId) {
      settle();
      return;
    }

    linking = true;
    attemptLinkWithBackoff(guestId).then((linked) => {
      if (linked) markStatsChanged();
      localStorage.removeItem(GUEST_ID_KEY);
      settle();
    });
  }, []);
}
