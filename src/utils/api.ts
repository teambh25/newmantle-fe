import { createClient } from '@/utils/supabase/client';
import { ensureGuestId } from '@/utils/guestId';
import { hasAuthCookie } from '@/utils/authHint';
import { askOnSessionStall, getTempGuestId, SESSION_WAIT_MS, settlesWithin, stallAnswerCount } from '@/utils/sessionCheck';

function headerFor(session: { access_token?: string } | null): Record<string, string> {
  if (session?.access_token) {
    return { 'Authorization': `Bearer ${session.access_token}` };
  }

  if (typeof window !== 'undefined') {
    // 처음 만들 때의 Amplitude guest_id 전송은 ensureGuestId가 한다
    const guestId = ensureGuestId();
    return { 'X-Guest-Id': guestId };
  }

  return {};
}

async function getAuthHeader(): Promise<Record<string, string>> {
  const { data: { session } } = await createClient().auth.getSession();
  return headerFor(session);
}

/**
 * 게임 요청용. 세션 확인(토큰 갱신)이 멈추면 끝없이 기다리지 않고 회원에게 다시 시도할지 묻는다.
 * 저장된 로그인이 없는 게스트는 묻지 않고 기다린다. 오프라인이면 묻지 않고 실패한다.
 * 게스트로 계속을 골랐으면 세션을 확인하지 않고 임시 게스트 id로 보낸다. 저장된 게스트 id는 쓰지 않는다
 */
async function getGameAuthHeader(): Promise<Record<string, string>> {
  for (;;) {
    const tempGuestId = getTempGuestId();
    if (tempGuestId) return { 'X-Guest-Id': tempGuestId };
    const answered = stallAnswerCount();
    const check = createClient().auth.getSession();
    if (await settlesWithin(check, SESSION_WAIT_MS) || !hasAuthCookie(document.cookie)) {
      return headerFor((await check).data.session);
    }
    if (!navigator.onLine) throw new Error("Request timeout");
    const choice = await askOnSessionStall(answered);
    if (choice === "cancel") throw new Error("Session check stalled");
  }
}

/** 게임 요청. 3초 제한은 세션 확인을 마친 뒤 서버 요청에만 건다 (세션 확인은 위에서 따로 기다린다) */
async function fetchGame(url: string): Promise<Response> {
  const headers = await getGameAuthHeader();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3000);
  try {
    return await fetch(url, { signal: controller.signal, headers });
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw new Error("Request timeout");
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface AnswerData {
  word: string;
  tag: string;
  description: string;
}

export interface SubmittedWord {
  word: string;
  similarity: number | null;
  rank: number;
  attempt: number;
  correct: boolean;
  answer?: AnswerData | null;
}

export interface HintResponse {
  hint: string;
  score: number | null;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

export const submitWord = async (
  word: string,
  attempt: number,
  gameDate: string
): Promise<SubmittedWord> => {
  const encodedWord = encodeURIComponent(word);
  const response = await fetchGame(`${API_BASE_URL}/v2/quizzes/${gameDate}/guess/${encodedWord}`);
  if (response.status === 404) {
    throw new Error("Invalid guess request");
  }
  if (response.status === 422) {
    throw new Error("Invalid date format");
  }
  if (response.status === 500) {
    throw new Error("Server error");
  }
  if (!response.ok) {
    throw new Error("API request failed");
  }
  const data = await response.json();

  return {
    word,
    similarity: data.score,
    rank: data.rank,
    attempt,
    correct: data.correct,
    answer: data.correct ? data.answer : null,
  };
};

// gameDate: KST 기준 YYYY-MM-DD 문자열 (Date로 변환하면 타임존에 따라 날짜가 밀림)
export const getHint = async (gameDate: string, rank: number): Promise<HintResponse> => {
  const formattedDate = gameDate;
  const response = await fetchGame(`${API_BASE_URL}/v2/quizzes/${formattedDate}/hint/${rank}`);
  if (response.status === 404) {
    throw new Error("Invalid hint request");
  }
  if (response.status === 422) {
    throw new Error("Invalid date format or rank");
  }
  if (!response.ok) {
    throw new Error("API request failed");
  }
  const data = await response.json();
  return {
    hint: JSON.parse(`"${data.hint}"`), // Unicode 문자열을 실제 한글로 변환
    score: data.score,
  };
};

// gameDate: KST 기준 YYYY-MM-DD 문자열
export const getRecentAnswer = async (gameDate: string): Promise<AnswerData> => {
  const formattedDate = gameDate;
  const response = await fetchGame(`${API_BASE_URL}/v2/quizzes/${formattedDate}/give-up`);
  if (response.status === 404) {
    throw new Error("Quiz not found for this date");
  }
  if (response.status === 422) {
    throw new Error("Future date or invalid format");
  }
  if (!response.ok) {
    throw new Error("API request failed");
  }

  const data = await response.json();
  return {
    word: data.word,
    tag: data.tag,
    description: data.description,
  };
};

import { DailyResult, StatOverviewResp } from "../types/stats";

/** 서버가 응답한 실패. 다시 보내도 같은 결과인지 상태 코드로 가린다 */
export class LinkGuestStatsError extends Error {
  constructor(readonly status: number) {
    super(`link failed: ${status}`);
    this.name = 'LinkGuestStatsError';
  }
}

export const linkGuestStats = async (guestId: string): Promise<void> => {
  const authHeader = await getAuthHeader();
  const response = await fetch(`${API_BASE_URL}/v2/stats/link`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeader },
    body: JSON.stringify({ guest_id: guestId }),
  });
  if (!response.ok && response.status !== 204) {
    throw new LinkGuestStatsError(response.status);
  }
};

/**
 * 현재 연속 정답 일수. 오늘(KST) 정답이 바로 반영된다. 게스트는 최대 7
 * as와 다른 신원으로 나가게 되면 보내지 않고 실패한다: 회원의 토큰 갱신이 실패하면 게스트 id가 붙어 다른 사람의 일수가 온다
 */
export const fetchStreak = async (as: "member" | "guest"): Promise<number> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const authHeader = await getAuthHeader();
    if (("Authorization" in authHeader) !== (as === "member")) throw new Error(`fetchStreak: not a ${as} session`);
    const response = await fetch(`${API_BASE_URL}/v2/stats/streak`, { signal: controller.signal, headers: { ...authHeader } });
    clearTimeout(timeoutId);
    if (!response.ok) throw new Error(`fetchStreak failed: ${response.status}`);
    const body = (await response.json()) as { current_streak: number };
    return body.current_streak;
  } catch (error) {
    if ((error as Error).name === "AbortError") throw new Error("Request timeout");
    throw error;
  }
};

/** 결과창 통계. 게임 요청과 같은 신원으로 조회해, 로그인 장애 때 임시 게스트로 끝낸 게임도 볼 수 있다 */
export const fetchDailyResult = async (gameDate: string): Promise<DailyResult> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  try {
    const tempGuestId = getTempGuestId();
    const headers: Record<string, string> = tempGuestId ? { 'X-Guest-Id': tempGuestId } : await getAuthHeader();
    const response = await fetch(`${API_BASE_URL}/v2/stats/daily/${gameDate}`, { signal: controller.signal, headers });
    if (!response.ok) throw new Error(`fetchDailyResult failed: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeoutId);
  }
};

export const fetchStatsOverview = async (startDate: string): Promise<StatOverviewResp> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const authHeader = await getAuthHeader();
    const response = await fetch(
      // 조회 범위의 끝은 서버가 KST 오늘로 정한다
      `${API_BASE_URL}/v2/stats?start_date=${startDate}`,
      {
        signal: controller.signal,
        headers: { ...authHeader }
      }
    );
    clearTimeout(timeoutId);
    if (response.status === 401) {
      throw new Error("Authentication failed");
    }
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw new Error("Request timeout");
    }
    throw error;
  }
};

