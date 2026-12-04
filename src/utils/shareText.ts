// 공유 텍스트: 요약 줄 + 최고 순위 흐름 + 링크 (docs/specs/share/plan.md, Dec-3~Dec-9, Dec-29, Dec-32~Dec-35)
// classic·excel이 같이 쓴다 (Dec-20)
import type { SubmittedWord } from "@/utils/api";
import type { GameData, ShareFlowEntry } from "@/hooks/useGameState";

export type ShareGame = Pick<GameData, "submittedWords" | "solvedAttempts" | "givenUp" | "initialConsonantHintUsed" | "shareFlow">;

/** 흐름 한 칸: 스스로 갱신한 순위, 힌트로 받은 순위, 초성 힌트, 생략 표시, 끝(정답 / 포기) */
export type FlowStep = ShareFlowEntry | "skip" | "solved" | "givenUp";

export interface ShareSummary {
  outcome: "solved" | "givenUp";
  /** 정답(포기) 시점 시도 횟수 */
  attempts: number;
  /** 화면 기록의 일반 힌트 개수 (Dec-9) */
  hintCount: number;
  consonantHintUsed: boolean;
  /** 최고 순위가 갱신된 순간의 순위들과 힌트, 끝. 마지막 순위가 정답(포기) 시점 순위 (Dec-5, Dec-32). 모르면 null (Dec-35) */
  flow: FlowStep[] | null;
}

const isHint = (w: SubmittedWord) => w.attempt === -1 && !w.correct && w.rank > 0;

/** 끝난 게임의 흐름과 요약. 흐름은 게임 중에 쌓은 것(Dec-35), 횟수는 화면 기록(Dec-9) */
export function summarizeShare(game: ShareGame): ShareSummary {
  const outcome = game.givenUp ? "givenUp" : "solved";
  return {
    outcome,
    attempts: game.solvedAttempts ?? 0,
    hintCount: game.submittedWords.filter(isHint).length,
    consonantHintUsed: game.initialConsonantHintUsed,
    flow: game.shareFlow ? [...game.shareFlow, outcome] : null,
  };
}

/** 흐름의 순위가 이보다 많으면 줄인다 */
const MAX_FLOW_RANKS = 10;
/** 줄일 때 끝에 남기는 순위 개수 (앞에는 첫 순위 하나) */
const KEPT_LAST_RANKS = 8;

/** 긴 흐름은 첫 순위와 마지막 순위들만 남기고 사이를 생략 표시로 (Dec-32) */
export function compactFlow(flow: FlowStep[]): FlowStep[] {
  const ranks = flow.slice(0, -1);
  if (ranks.length <= MAX_FLOW_RANKS) return flow;
  return [ranks[0], "skip", ...ranks.slice(-KEPT_LAST_RANKS), flow[flow.length - 1]];
}

function flowText(step: FlowStep): string {
  if (typeof step === "number") return String(step);
  if (typeof step === "object") return `💡${step.hint}`;
  return step === "consonant" ? "🔤" : "…";
}

const rankOf = (step: FlowStep) => (typeof step === "number" ? step : typeof step === "object" ? step.hint : null);

/** 요약 줄의 힌트 괄호: 초성 힌트도 횟수에 넣는다 (Dec-33) */
function hintNote({ hintCount, consonantHintUsed }: ShareSummary): string {
  const total = hintCount + (consonantHintUsed ? 1 : 0);
  if (total === 0) return "";
  if (hintCount === 0) return " (초성 힌트 1회)";
  return consonantHintUsed ? ` (초성 포함 힌트 ${total}회)` : ` (힌트 ${total}회)`;
}

/** 일반 링크: UTM만 (Dec-19, Dec-29) */
export function buildShareLink(origin: string): string {
  const params = new URLSearchParams({
    utm_source: "newmantle",
    utm_medium: "share",
    utm_campaign: "game_completion",
    utm_content: "brag",
  });
  return `${origin}/?${params.toString()}`;
}

/** 공유 텍스트. 입력한 단어는 넣지 않는다 (Dec-2) */
export function buildShareText({ gameDate, summary, link }: { gameDate: string; summary: ShareSummary; link: string }): string {
  const [, month, day] = gameDate.split("-").map(Number);
  const solved = summary.outcome === "solved";
  // 끝(정답 / 포기)은 문장으로 따로 쓰므로 화살표 줄은 순위만 (Dec-33)
  const ranks = summary.flow ? compactFlow(summary.flow).slice(0, -1) : [];
  const lines = [
    `${month}/${day} 뉴맨틀`,
    (solved ? `${summary.attempts}번 만에 정답` : `${summary.attempts}번 시도 후 포기`) + hintNote(summary),
  ];
  // 순위권 단어 없이 끝났으면 흐름과 끝 문장 없이 요약 줄만 (요약 줄과 같은 말이 반복된다). 시작 순위는 🔤를 건너뛴다 (Dec-34)
  const startRank = ranks.map(rankOf).find((r) => r !== null);
  if (startRank !== undefined) {
    lines.push(
      "",
      `${startRank}위부터 시작한 나의 도전`,
      ranks.map(flowText).join(" → "),
      solved ? "마침내 정답!" : "아쉽게 포기 🏳️"
    );
  }
  lines.push("", "너도 오늘의 단어에 도전해봐!", link);
  return lines.join("\n");
}
