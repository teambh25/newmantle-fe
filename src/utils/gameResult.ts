// 결과창과 공유 이미지에 같이 쓰는 내 결과: 제목, 힌트 횟수, 걸린 시간
import type { GameData } from "@/hooks/useGameState";

export type ResultTitle =
  | { kind: "order"; order: number }
  | { kind: "streak"; days: number }
  | { kind: "solved" }
  | { kind: "givenUp" };

interface ResultTitleInput {
  givenUp: boolean;
  /** 그날 몇 번째로 맞혔는지. 100번째 뒤이거나 못 받았으면 null */
  solveOrder: number | null;
  streak: number | null;
}

/** 가장 드문 것부터: 순번 → 연속 일수(1일 연속은 어색해 2일부터) → 기본 축하 */
export function resultTitle({ givenUp, solveOrder, streak }: ResultTitleInput): ResultTitle {
  if (givenUp) return { kind: "givenUp" };
  if (solveOrder !== null) return { kind: "order", order: solveOrder };
  if (streak !== null && streak >= 2) return { kind: "streak", days: streak };
  return { kind: "solved" };
}

export function resultTitleText(title: ResultTitle): string {
  switch (title.kind) {
    case "order":
      return `🎉 ${title.order}번째로 정답을 맞혔어요!`;
    case "streak":
      return `🎉 ${title.days}일 연속으로 맞혔어요!`;
    case "solved":
      return "🎉 정답을 맞혔어요!";
    case "givenUp":
      return "게임을 포기했어요.";
  }
}

/** excel 성적 행: 맞힌 순번 → 없으면 연속 일수, 그리고 상위 %. 적을 것이 없으면 null */
export function scoreText({ solveOrder, streak, topPercent }: { solveOrder: number | null; streak: number | null; topPercent: number | null }): string | null {
  const title = resultTitle({ givenUp: false, solveOrder, streak });
  const parts = [
    title.kind === "order" && `${title.order}번째 정답`,
    title.kind === "streak" && `${title.days}일 연속 정답`,
    topPercent !== null && `상위 ${topPercent}%`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** 서버처럼 초성 힌트도 1회로 센다. hintUsed는 일반 힌트만 센 값이다 */
export function hintCount(game: Pick<GameData, "hintUsed" | "initialConsonantHintUsed">): number {
  return game.hintUsed + (game.initialConsonantHintUsed ? 1 : 0);
}

/** 첫 행동부터 끝날 때까지. 끝난 시각을 저장하기 전에 끝낸 기록이면 null */
export function elapsedMs({ firstActionAt, endedAt }: Pick<GameData, "firstActionAt" | "endedAt">): number | null {
  if (endedAt === null) return null;
  return Math.max(0, endedAt - (firstActionAt ?? endedAt));
}

export function formatElapsed(ms: number): string {
  // 첫 단어에 맞히면 0초라 1초로 올린다
  const total = Math.max(1, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  // 1시간이 넘으면 초는 의미가 없다
  const seconds = hours > 0 ? 0 : total % 60;
  return [hours > 0 && `${hours}시간`, minutes > 0 && `${minutes}분`, seconds > 0 && `${seconds}초`].filter(Boolean).join(" ");
}
