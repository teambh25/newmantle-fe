"use client";
// 연속 정답 일수. 그날 정답이 되면 한 번 받아 날짜·사용자와 함께 저장한다.
// 공유는 버튼을 누른 뒤 요청을 기다리면 모바일 사파리가 공유 시트를 막아서, 미리 받아 둔 값만 쓴다
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { fetchStreak } from "@/utils/api";
import type { GameData } from "@/hooks/useGameState";
import { isGuestLinkPending, onGuestLinkSettled } from "@/hooks/useGuestLink";
import { ensureGuestId } from "@/utils/guestId";
import { isTempGuest, subscribeSessionStall } from "@/utils/sessionCheck";

const STREAK_KEY = "newmantle_streak";

interface StoredStreak {
  date: string;
  /** 회원 id 또는 guest:게스트 id */
  userId: string;
  streak: number;
}

function readStored(date: string, userId: string): number | null {
  try {
    const stored = JSON.parse(localStorage.getItem(STREAK_KEY) ?? "null") as StoredStreak | null;
    if (stored?.date === date && stored.userId === userId && typeof stored.streak === "number") return stored.streak;
  } catch {
    // 깨진 값이면 다시 받는다
  }
  return null;
}

function store(value: StoredStreak) {
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify(value));
  } catch {
    // 저장 못 해도 이번 화면에서는 쓴다
  }
}

interface StreakOptions {
  gameDate: string;
  /** 로그인한 회원 id. 게스트면 null, 아직 모르거나 로그인 장애면 undefined */
  userId: string | null | undefined;
  game: Pick<GameData, "gameCompleted" | "givenUp">;
}

/** 받아 둔 연속 일수. 정답 전, 포기, 아직 못 받음(조회 중·실패)이면 null */
export function useStreak({ gameDate, userId, game }: StreakOptions): number | null {
  // 포기 뒤 정답 단어를 입력해도 포기 기록이 남으므로 포기를 먼저 본다
  const solved = game.gameCompleted && !game.givenUp;
  const [streak, setStreak] = useState<number | null>(null);
  const [linkSettledCount, setLinkSettledCount] = useState(0);
  // 실패해도 이 화면에서는 다시 부르지 않는다. 서버 장애 중 반복 호출을 막는다
  const requestedRef = useRef<string | null>(null);
  const currentKeyRef = useRef<string | null>(null);

  // 임시 게스트로 푼 정답은 회원 기록이 아니라 회원 연속 일수를 묻지 않는다
  const tempGuest = useSyncExternalStore(subscribeSessionStall, isTempGuest, () => false);

  useEffect(() => onGuestLinkSettled(() => setLinkSettledCount((n) => n + 1)), []);

  useEffect(() => {
    const isMember = !!userId;
    // 게스트 id는 처음 읽을 때 만들어지므로 맞힌 뒤에만 읽는다
    const owner = userId ?? (userId === null && solved ? `guest:${ensureGuestId()}` : null);
    const key = owner && gameDate ? `${gameDate}|${owner}` : null;
    currentKeyRef.current = key;
    if (!key || !owner) {
      setStreak(null);
      return;
    }
    const stored = readStored(gameDate, owner);
    setStreak(stored);
    // 게스트 때 푼 기록은 합치기가 끝나야 회원 일수에 들어간다.
    // 게스트는 기다리지 않는다: 로그인하려다 그만두면 합칠 기록 표시가 남아 끝나지 않는다
    if (stored !== null || !solved || tempGuest || (isMember && isGuestLinkPending()) || requestedRef.current === key) return;

    requestedRef.current = key;
    fetchStreak(isMember ? "member" : "guest")
      .then((days) => {
        store({ date: gameDate, userId: owner, streak: days });
        if (currentKeyRef.current === key) setStreak(days);
      })
      .catch(() => {
        // 연속 일수 없이 공유한다
      });
  }, [gameDate, userId, solved, tempGuest, linkSettledCount]);

  return streak;
}
