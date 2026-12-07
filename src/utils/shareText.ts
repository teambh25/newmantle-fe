// 공유 텍스트: 게임 이름과 결과, 날짜 설명 줄과 스파크라인, 시도 줄과 결과 문장, 도전 문장과 링크. classic·excel이 같이 쓴다
import type { SubmittedWord } from "@/utils/api";
import type { GameData, ShareFlowEntry } from "@/hooks/useGameState";

export type ShareGame = Pick<GameData, "submittedWords" | "solvedAttempts" | "givenUp" | "initialConsonantHintUsed" | "shareFlow">;
type Outcome = "solved" | "givenUp";

/** 입력 막대가 이보다 많으면 묶는다 */
const MAX_BARS = 15;
/** 끝 표시를 뺀 스파크라인 칸 수 상한. 폰 메신저에서 한 줄에 들어가는 길이 */
const MAX_CELLS = 15;
const HINT_CELL = "💡";
const CONSONANT_CELL = "🔤";
const SKIP_CELL = "⋯";
const END_CELL: Record<Outcome, string> = { solved: "🎯", givenUp: "🏳️" };

// ▄·█는 PC 디스코드 웹에서 다른 글꼴로 그려져 다른 막대와 바닥이 어긋나서 쓰지 않는다
function bar(rank: number): string {
  if (rank <= 0) return "▁"; // 순위 밖
  if (rank > 300) return "▂";
  if (rank > 100) return "▃";
  if (rank > 20) return "▅";
  return "▇";
}

/** 묶인 입력은 그중 가장 높은 순위로 그린다 */
function binBar(ranks: number[]): string {
  const ranked = ranks.filter((r) => r > 0);
  return bar(ranked.length ? Math.min(...ranked) : -1);
}

/** 입력마다 한 칸, 힌트·초성은 받은 자리에. 길면 첫 칸과 최근 칸만 남긴다 */
export function sparkline(flow: ShareFlowEntry[], outcome: Outcome): string {
  const guessCount = flow.filter((e) => typeof e === "number").length;
  const perBar = Math.max(1, Math.ceil(guessCount / MAX_BARS));
  const cells: string[] = [];
  let bin: number[] = [];
  const flush = () => {
    if (bin.length) cells.push(binBar(bin));
    bin = [];
  };
  for (const e of flow) {
    if (e === "answer") continue;
    if (typeof e === "number") {
      bin.push(e);
      if (bin.length === perBar) flush();
      continue;
    }
    flush();
    const cell = e === "consonant" ? CONSONANT_CELL : HINT_CELL;
    // 이어진 힌트는 한 칸. 횟수는 시도 줄에 있다
    if (!(cell === HINT_CELL && cells.at(-1) === HINT_CELL)) cells.push(cell);
  }
  flush();
  // 힌트·순위 밖이 번갈아 오면 묶어도 줄지 않아서 앞을 생략한다
  const shown = cells.length <= MAX_CELLS ? cells : [cells[0], SKIP_CELL, ...cells.slice(-(MAX_CELLS - 2))];
  return shown.join("") + END_CELL[outcome];
}

/** 이 기기에서 처음부터 끝까지 기록한 흐름인지. 제출 칸 수가 시도 횟수와 같아야 한다 */
function completeFlow(game: ShareGame): ShareFlowEntry[] | null {
  const flow = game.shareFlow;
  if (!flow) return null;
  const submissions = flow.filter((e) => typeof e === "number" || e === "answer").length;
  return submissions === (game.solvedAttempts ?? 0) ? flow : null;
}

/** 끝나기 전 가장 높은 순위. 힌트로 받은 순위도 들어간다. 순위권 단어가 없으면 null */
function bestRank(game: ShareGame): { rank: number; byHint: boolean } | null {
  const end = game.solvedAttempts ?? 0;
  let best: SubmittedWord | null = null;
  for (const w of game.submittedWords) {
    if (w.correct || w.rank == null || w.rank <= 0) continue;
    const byHint = w.attempt === -1;
    if (!byHint && w.attempt > end) continue; // 끝난 뒤 입력
    if (!best || w.rank < best.rank) best = w;
  }
  return best && { rank: best.rank, byHint: best.attempt === -1 };
}

function streakEmoji(days: number): string {
  if (days >= 100) return " 👑";
  if (days >= 30) return " 🏆";
  if (days >= 7) return " 🌟";
  if (days >= 2) return " 🔥";
  return "";
}

/** 첫 줄. 연속 일수가 있으면 일수, 없으면(게스트, 포기, 못 받음) 오늘의 단어 결과 한 문장 */
function outcomeLine(outcome: Outcome, streak: number | null): string {
  // 포기한 날은 연속이 끊겨 일수를 붙이지 않는다. 정답이어도 0이 올 수 있다(자정을 넘겨 어제 퀴즈를 맞혔는데 오늘은 포기 등)
  if (outcome === "solved" && streak !== null && streak >= 1) return `[뉴맨틀] ${streak}일 연속 성공${streakEmoji(streak)}`;
  return outcome === "solved" ? "[뉴맨틀] 오늘의 단어 맞추기 성공" : "[뉴맨틀] 오늘의 단어 맞추기 실패";
}

/** 일반 힌트 횟수는 초성을 빼고 센다 */
function tryLine(game: ShareGame): string {
  const hints = game.submittedWords.filter((w) => w.attempt === -1 && !w.correct && w.rank > 0).length;
  const notes = [hints > 0 ? `힌트 ${hints}회` : null, game.initialConsonantHintUsed ? "초성 사용" : null].filter(Boolean);
  return [`${game.solvedAttempts ?? 0}번 시도`, ...(notes.length ? notes : ["힌트 X"])].join(" · ");
}

/** 힌트로 받은 순위를 그냥 적으면 스스로 찾은 것처럼 읽혀서 힌트라고 밝힌다 */
function resultLine(outcome: Outcome, best: ReturnType<typeof bestRank>): string | null {
  const where = best && (best.byHint ? `${best.rank}위 힌트` : `${best.rank}위 단어`);
  if (outcome === "solved") return where ? `${where}에서 정답` : "바로 정답";
  return where ? `${where}에서 포기` : null;
}

/** 일반 링크: 공유자 정보 없이 UTM만 */
export function buildShareLink(origin: string): string {
  const params = new URLSearchParams({
    utm_source: "newmantle",
    utm_medium: "share",
    utm_campaign: "game_completion",
    utm_content: "brag",
  });
  return `${origin}/?${params.toString()}`;
}

interface ShareTextInput {
  gameDate: string;
  game: ShareGame;
  /** 회원의 연속 정답 일수. 게스트이거나 아직 못 받았으면 null */
  streak: number | null;
  /** null이면 링크와 도전 문장을 뺀다 */
  link: string | null;
}

/** 입력한 단어는 넣지 않는다 */
export function buildShareText({ gameDate, game, streak, link }: ShareTextInput): string {
  const outcome: Outcome = game.givenUp ? "givenUp" : "solved";
  const lines = [outcomeLine(outcome, streak)];

  // 막대와 이모지만 있으면 무엇인지 알 수 없어 날짜와 함께 설명 줄을 둔다
  const flow = completeFlow(game);
  if (flow) {
    const [, month, day] = gameDate.split("-").map(Number);
    lines.push("", `${month}월 ${day}일 플레이 기록`, sparkline(flow, outcome));
  }

  lines.push("", tryLine(game));
  const result = resultLine(outcome, bestRank(game));
  if (result) lines.push(result);

  if (link) lines.push("", "오늘의 단어 도전하기", link);
  return lines.join("\n");
}
