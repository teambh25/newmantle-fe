import type { SubmittedWord } from "@/utils/api";
import type { ShareFlowEntry } from "@/hooks/useGameState";

// 힌트 / 포기 규칙: docs/rules/hint-giveup.md

// 순위권 단어가 없을 때 주는 첫 힌트 순위 (A-1).
export const FIRST_HINT_RANK = 999;
// 일반 힌트로 줄 수 있는 가장 높은 순위이자, 최고 순위가 이 값 이내면 일반 힌트를 막는 기준 (A-6).
export const HINT_LIMIT_RANK = 20;
// 다음 힌트 순위 = 최고 순위 × 이 비율 (A-5).
export const HINT_RATIO = 0.75;

/**
 * 지금까지 나온 단어 중 가장 높은 순위.
 * 순위 밖(-1), 초성 힌트(0), 정답 행은 제외한다. 없으면 null.
 */
export function getTopRank(words: SubmittedWord[]): number | null {
  let top: number | null = null;
  for (const word of words) {
    if (word.correct) continue;
    if (word.rank == null || word.rank <= 0) continue;
    if (top === null || word.rank < top) top = word.rank;
  }
  return top;
}

export function getNextHintRank(topRank: number | null): number {
  if (topRank === null) return FIRST_HINT_RANK;
  return Math.max(HINT_LIMIT_RANK, Math.round(topRank * HINT_RATIO));
}

export function isHintDisabled(topRank: number | null): boolean {
  return topRank !== null && topRank <= HINT_LIMIT_RANK;
}

/** 단어 목록 순서: 순위 순, 순위 밖은 뒤에서 유사도 순 */
export function compareByRank(a: SubmittedWord, b: SubmittedWord): number {
  if (a.rank === -1 && b.rank === -1) return (b.similarity ?? 0) - (a.similarity ?? 0);
  if (a.rank === -1) return 1;
  if (b.rank === -1) return -1;
  return a.rank - b.rank;
}

/**
 * 단어 목록을 시간 순(오래된 것이 앞)으로.
 * 공유 흐름 기록(flow)이 있으면 그 순서를 따른다: 일어난 순서대로 쌓이고, 이미 낸 단어를 다시 낸 것은 들어 있지 않다.
 * 흐름 기록을 바꾸면 기록 표 기록순도 같이 바뀐다. 기록에 없는 단어(정답·포기 뒤에 낸 단어, 포기로 받은 정답)는 그 뒤에
 */
export function chronological(words: SubmittedWord[], flow?: ShareFlowEntry[] | null): SubmittedWord[] {
  if (!flow) return guessChronological(words);
  const placed = new Set<SubmittedWord>();
  const take = (w: SubmittedWord | undefined) => w && placed.add(w);
  let submitted = 0;
  for (const entry of flow) {
    if (typeof entry === "number" || entry === "answer") {
      submitted += 1;
      take(words.find((w) => w.attempt === submitted && w.correct === (entry === "answer")));
    } else if (entry === "consonant") {
      take(words.find((w) => w.attempt === -1 && w.rank === 0));
    } else {
      take(words.find((w) => w.attempt === -1 && w.rank === entry.hint));
    }
  }
  return [...Array.from(placed), ...guessChronological(words.filter((w) => !placed.has(w)))];
}

/**
 * 흐름 기록이 없을 때: 저장 순서(최근 것이 앞)로 짐작한다. 입력 단어는 시도 번호로 줄 세우고(다시 내면 저장 맨 앞으로 옮겨지므로),
 * 힌트는 번호가 없어서 저장에서 바로 앞(더 오래된 쪽)에 있던 입력 번호 뒤에 둔다. 다시 낸 단어가 있으면 힌트 자리가 틀릴 수 있다
 */
function guessChronological(words: SubmittedWord[]): SubmittedWord[] {
  let lastAttempt = 0;
  const keyed = [...words].reverse().map((w, i) => {
    if (w.attempt >= 1) lastAttempt = Math.max(lastAttempt, w.attempt);
    return { w, key: w.attempt >= 1 ? w.attempt : lastAttempt + 0.5, i };
  });
  return keyed.sort((a, b) => a.key - b.key || a.i - b.i).map((k) => k.w);
}
