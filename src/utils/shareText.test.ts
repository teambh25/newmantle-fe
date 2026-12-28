// 로직: 공유 텍스트(게임 이름과 결과, 날짜 설명 줄과 스파크라인, 시도 줄, 결과 문장, 도전 링크)와 공유 링크
// 흐름을 쌓는 규칙은 src/hooks/useGameState.shareFlow.test.ts
import { describe, expect, it } from "vitest";
import type { SubmittedWord } from "@/utils/api";
import type { ShareFlowEntry } from "@/hooks/useGameState";
import { buildShareLink, buildShareText, sparkline, type ShareGame } from "./shareText";

const LINK = "https://newmantle.kr/?utm_content=brag";
const BARS = /[▁▂▃▅▇]/;

const guess = (word: string, rank: number, attempt: number): SubmittedWord => ({ word, similarity: 50, rank, attempt, correct: false });
const hint = (word: string, rank: number): SubmittedWord => ({ word, similarity: 50, rank, attempt: -1, correct: false });
const consonantRow: SubmittedWord = { word: "ㅎㅂㄹㄱ", similarity: null, rank: 0, attempt: -1, correct: false };
const answerRow = (attempt: number): SubmittedWord => ({ word: "해바라기", similarity: 100, rank: null as unknown as number, attempt, correct: true });
const giveUpRow = (attempt: number): SubmittedWord => ({ word: "해바라기", similarity: 100, rank: 0, attempt, correct: true });

/** 흐름대로 진행한 게임 기록. 목록은 화면처럼 최신이 위 */
function played(flow: ShareFlowEntry[], end: "solved" | "givenUp" = "solved"): ShareGame {
  const words: SubmittedWord[] = [];
  let attempt = 0;
  flow.forEach((e, i) => {
    if (e === "answer") words.unshift(answerRow(++attempt));
    else if (e === "consonant") words.unshift(consonantRow);
    else if (typeof e === "object") words.unshift(hint(`힌트단어${i}`, e.hint));
    else words.unshift(guess(`입력단어${i}`, e, ++attempt));
  });
  if (end === "givenUp") words.unshift(giveUpRow(attempt));
  return {
    submittedWords: words,
    solvedAttempts: attempt,
    givenUp: end === "givenUp",
    hintUsed: flow.filter((e) => typeof e === "object").length,
    initialConsonantHintUsed: flow.includes("consonant"),
    shareFlow: flow,
  };
}

const text = (game: ShareGame, { streak = null as number | null, link = LINK as string | null } = {}) =>
  buildShareText({ gameDate: "2026-12-03", game, streak, link });
const lines = (t: string) => t.split("\n");
/** 첫 줄: 게임 이름과 결과(연속 일수 또는 오늘의 단어 결과) */
const headline = (t: string) => lines(t)[0];
const tryIndex = (t: string) => lines(t).findIndex((l) => /번 시도/.test(l));
const tryLine = (t: string) => lines(t)[tryIndex(t)];
/** 시도 줄 다음 줄. 결과 문장이 없으면 빈 줄 */
const resultLine = (t: string) => lines(t)[tryIndex(t) + 1] ?? "";
const cells = (s: string) => Array.from(new Intl.Segmenter().segment(s), (x) => x.segment);

describe("스파크라인", () => {
  it("입력이 칸 수 이하 → 입력마다 한 칸, 순위 밖은 가장 낮은 막대", () => {
    expect(sparkline([500, -1, 280, "answer"], "solved")).toBe("▂▁▃🎯");
  });

  it("순위 구간 경계(순위 밖·999·301·300·101·100·21·20·1) → 구간마다 다른 높이, 같은 구간은 같은 높이", () => {
    expect(sparkline([-1, 999, 301, 300, 101, 100, 21, 20, 1, "answer"], "solved")).toBe("▁▂▂▃▃▅▅▇▇🎯");
  });

  it("입력 30개 → 15칸으로 묶이고, 묶은 칸은 그 구간의 가장 높은 순위 높이", () => {
    const flow: ShareFlowEntry[] = Array.from({ length: 30 }, () => -1);
    flow[6] = 500;
    flow[7] = 10; // 6·7번째 입력이 한 칸으로 묶임
    flow[29] = "answer";
    expect(sparkline(flow, "solved")).toBe("▁▁▁▇▁▁▁▁▁▁▁▁▁▁▁🎯");
  });

  it("힌트 사이에 입력 → 힌트·초성 칸이 받은 자리에 있음", () => {
    expect(sparkline([500, { hint: 400 }, "consonant", 280, "answer"], "solved")).toBe("▂💡🔤▃🎯");
  });

  it("힌트를 연달아 받음 → 힌트 칸 하나", () => {
    expect(sparkline([500, { hint: 400 }, { hint: 300 }, 280, "answer"], "solved")).toBe("▂💡▃🎯");
  });

  it("힌트·순위 밖이 번갈아 칸 수를 넘음 → 첫 칸, 생략 표시, 최근 칸. 끝 표시를 뺀 칸 수가 15를 넘지 않음", () => {
    const flow: ShareFlowEntry[] = [500];
    for (let i = 0; i < 20; i++) flow.push({ hint: 400 - i * 10 }, -1);
    flow.push(30, "answer");
    const c = cells(sparkline(flow, "solved"));
    expect(c.slice(0, 2)).toEqual(["▂", "⋯"]);
    expect(c.slice(-4)).toEqual(["▁", "💡", "▅", "🎯"]);
    expect(c.length - 1).toBe(15);
  });

  it("정답 / 포기 → 끝 표시가 다름", () => {
    const solved = cells(sparkline([500, "answer"], "solved")).at(-1);
    const givenUp = cells(sparkline([500], "givenUp")).at(-1);
    expect(solved).not.toBe(givenUp);
    expect(givenUp).not.toMatch(BARS);
  });
});

describe("공유 텍스트", () => {
  it("힌트 없음 / 초성만 / 일반만 / 둘 다 → 초성을 1회로 합친 횟수 하나만 적는다", () => {
    const none = tryLine(text(played([500, "answer"])));
    const consonantOnly = tryLine(text(played(["consonant", 500, "answer"])));
    const hintsOnly = tryLine(text(played([500, { hint: 400 }, { hint: 300 }, "answer"])));
    const both = tryLine(text(played([500, { hint: 400 }, { hint: 300 }, "consonant", "answer"])));
    expect(none).not.toMatch(/힌트 \d/);
    expect([consonantOnly, hintsOnly, both].map((l) => l.match(/힌트 (\d+)회/)?.[1])).toEqual(["1", "2", "3"]);
    expect(both).not.toMatch(/초성/);
  });

  it("스스로 찾은 순위가 최고인 채 정답 → 결과 문장에 그 순위, 힌트 표시 없음", () => {
    const r = resultLine(text(played([500, { hint: 400 }, 105, "answer"])));
    expect(r).toMatch(/105위/);
    expect(r).not.toMatch(/힌트/);
  });

  it("힌트로 받은 순위가 최고인 채 정답 / 포기 → 결과 문장에 그 순위와 힌트 표시", () => {
    for (const game of [played([500, { hint: 20 }, -1, "answer"]), played([500, { hint: 20 }, -1], "givenUp")]) {
      const r = resultLine(text(game));
      expect(r).toMatch(/20위/);
      expect(r).toMatch(/힌트/);
    }
  });

  it("포기 뒤 더 높은 순위 단어 입력 → 결과 문장은 포기 시점의 최고 순위", () => {
    const game = played([500, 150], "givenUp");
    game.submittedWords.unshift(guess("포기뒤입력", 3, 3));
    const r = resultLine(text(game));
    expect(r).toMatch(/150위/);
    expect(r).not.toMatch(/3위/);
  });

  it("순위권 단어 없이 정답 → 바로 찾았다는 결과 문장, 순위 없음", () => {
    const r = resultLine(text(played([-1, -1, "answer"])));
    expect(r).not.toBe("");
    expect(r).not.toMatch(/\d/);
  });

  it("순위권 단어 없이 포기 → 결과 문장 없음", () => {
    expect(resultLine(text(played([-1, -1], "givenUp")))).toBe("");
  });

  it("정답, 연속 1일 / 2일 / 6일 / 7일 / 29일 / 30일 / 99일 / 100일 → 연속 일수, 구간 이모지는 1일 없음, 2·6일 같은 이모지, 7·29일, 30·99일, 100일이 각각 다름", () => {
    const game = played([500, "answer"]);
    const emojiOf = (n: number) => {
      const h = headline(text(game, { streak: n }));
      expect(h).toContain(`${n}일`);
      return h.slice(h.indexOf(`${n}일`)).replace(/^\S+\s*/, "").match(new RegExp("\\p{Extended_Pictographic}", "u"))?.[0] ?? null;
    };
    expect(emojiOf(1)).toBeNull();
    expect(emojiOf(2)).toBe(emojiOf(6));
    expect(emojiOf(7)).toBe(emojiOf(29));
    expect(emojiOf(30)).toBe(emojiOf(99));
    const tiers = [emojiOf(2), emojiOf(7), emojiOf(30), emojiOf(100)];
    expect(tiers.every((e) => e !== null)).toBe(true);
    expect(new Set(tiers).size).toBe(4);
  });

  it("포기 (연속 일수 있음) → 연속 일수 없이 포기 결과", () => {
    const game = played([500], "givenUp");
    expect(headline(text(game, { streak: 5 }))).toBe(headline(text(game)));
    expect(headline(text(game, { streak: 5 }))).not.toBe(headline(text(played([500, "answer"]))));
  });

  it("정답, 연속 일수 없음(조회 중·실패) → 연속 일수 없이 오늘의 단어 결과 문장", () => {
    expect(headline(text(played([500, "answer"])))).not.toMatch(/\d/);
  });

  it("정답, 연속 0일 → 연속 일수가 없을 때와 같은 첫 줄", () => {
    const game = played([500, "answer"]);
    expect(headline(text(game, { streak: 0 }))).toBe(headline(text(game)));
  });

  it("흐름 기록 없음 / 기록 속 제출 수가 시도 횟수와 다름 → 날짜 설명 줄과 스파크라인 없이 나머지는 그대로", () => {
    const complete = played([500, { hint: 400 }, 105, "answer"]);
    const full = lines(text(complete));
    const sparkAt = full.findIndex((l) => BARS.test(l));
    // 스파크라인, 바로 위 날짜 설명 줄, 그 위 빈 줄을 뺀 나머지
    const withoutSpark = full.filter((_, i) => i < sparkAt - 2 || i > sparkAt);

    const unknown = { ...complete, shareFlow: null };
    const mismatched = { ...complete, shareFlow: [105, "answer"] as ShareFlowEntry[] };
    for (const game of [unknown, mismatched]) {
      const t = text(game);
      expect(t).not.toMatch(BARS);
      expect(lines(t)).toEqual(withoutSpark);
    }
  });

  it("입력 0개로 포기 → 시도 0번과 포기 끝 표시만 있는 스파크라인", () => {
    const t = text(played([], "givenUp"));
    expect(tryLine(t)).toMatch(/0번/);
    expect(lines(t)).toContain("🏳️");
  });

  it("링크 끔 → 링크와 도전 문장 없음", () => {
    const game = played([500, "answer"]);
    const withLink = lines(text(game)).filter((l) => l !== "");
    const without = lines(text(game, { link: null })).filter((l) => l !== "");
    expect(without.join("\n")).not.toContain("http");
    expect(without).toEqual(withLink.slice(0, -2));
  });
});

describe("공유 링크", () => {
  it("어느 경우든 → 링크에 공유자 정보·게임 날짜·시도 횟수가 없고 utm_content=brag, 스파크라인 설명 줄에 게임 날짜, 텍스트에 입력한 단어가 없음", () => {
    const link = buildShareLink("https://newmantle.kr");
    const params = new URL(link).searchParams;
    for (const key of ["sharer_type", "sharer_id", "game_date", "shared_attempts"]) expect(params.has(key)).toBe(false);
    expect(params.get("utm_content")).toBe("brag");

    const game = played([150, { hint: 113 }, "consonant", 105, "answer"]);
    const t = buildShareText({ gameDate: "2026-12-03", game, streak: 3, link });
    const sparkAt = lines(t).findIndex((l) => BARS.test(l));
    expect(lines(t)[sparkAt - 1]).toContain("12월 3일");
    expect(t).toContain(link);
    for (const w of game.submittedWords) expect(t).not.toContain(w.word);
  });
});
