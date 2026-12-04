// 로직: 공유 텍스트의 요약·흐름 줄과 공유 링크 (docs/specs/share/plan.md 4, Dec-5, Dec-8, Dec-9, Dec-29, Dec-32~Dec-35)
// 흐름을 쌓는 규칙은 src/hooks/useGameState.shareFlow.test.ts
import { describe, expect, it } from "vitest";
import type { SubmittedWord } from "@/utils/api";
import { buildShareLink, buildShareText, compactFlow, summarizeShare, type FlowStep, type ShareGame } from "./shareText";

const LINK = "https://newmantle.kr/?utm_content=brag";
const guess = (word: string, rank: number, attempt: number): SubmittedWord => ({ word, similarity: 50, rank, attempt, correct: false });
const hint = (word: string, rank: number): SubmittedWord => ({ word, similarity: 50, rank, attempt: -1, correct: false });
const consonant: SubmittedWord = { word: "ㅎㅂㄹㄱ", similarity: null, rank: 0, attempt: -1, correct: false };
const answer = (attempt: number): SubmittedWord => ({ word: "해바라기", similarity: 100, rank: null as unknown as number, attempt, correct: true });
const giveUpRow = (attempt: number): SubmittedWord => ({ word: "해바라기", similarity: 100, rank: 0, attempt, correct: true });

const solved = (words: SubmittedWord[], solvedAttempts: number, shareFlow: ShareGame["shareFlow"]): ShareGame => ({
  submittedWords: words,
  solvedAttempts,
  givenUp: false,
  initialConsonantHintUsed: words.includes(consonant),
  shareFlow,
});

describe("요약", () => {
  it("150위 → 힌트 113위 → 105위 → 정답 → 3번 만에 정답, 일반 힌트 1회, 흐름 끝은 정답", () => {
    const s = summarizeShare(solved([answer(3), guess("나", 105, 2), hint("힌트", 113), guess("가", 150, 1)], 3, [150, { hint: 113 }, 105]));
    expect(s.outcome).toBe("solved");
    expect(s.attempts).toBe(3);
    expect(s.hintCount).toBe(1);
    expect(s.consonantHintUsed).toBe(false);
    expect(s.flow).toEqual([150, { hint: 113 }, 105, "solved"]);
  });

  it("초성 힌트 사용 → 초성 힌트 사용으로 표시, 일반 힌트 0회", () => {
    const s = summarizeShare(solved([answer(2), guess("가", 40, 1), consonant], 2, ["consonant", 40]));
    expect(s.consonantHintUsed).toBe(true);
    expect(s.hintCount).toBe(0);
  });

  it("200위 → 8위 → 포기 → 시도 2번, 흐름 끝은 포기", () => {
    const s = summarizeShare({
      submittedWords: [giveUpRow(2), guess("나", 8, 2), guess("가", 200, 1)],
      solvedAttempts: 2,
      givenUp: true,
      initialConsonantHintUsed: false,
      shareFlow: [200, 8],
    });
    expect(s.outcome).toBe("givenUp");
    expect(s.attempts).toBe(2);
    expect(s.flow).toEqual([200, 8, "givenUp"]);
  });

  it("입력 0개 → 포기 → 시도 0번, 흐름은 포기만", () => {
    const s = summarizeShare({ submittedWords: [giveUpRow(0)], solvedAttempts: 0, givenUp: true, initialConsonantHintUsed: false, shareFlow: [] });
    expect(s.attempts).toBe(0);
    expect(s.flow).toEqual(["givenUp"]);
  });

  it("포기 뒤 추가 입력과 정답 → 시도 횟수에 반영되지 않음", () => {
    const s = summarizeShare({
      submittedWords: [answer(3), guess("나", 5, 2), giveUpRow(1), guess("가", 200, 1)],
      solvedAttempts: 1,
      givenUp: true,
      initialConsonantHintUsed: false,
      shareFlow: [200],
    });
    expect(s.outcome).toBe("givenUp");
    expect(s.attempts).toBe(1);
  });
});

describe("흐름 줄", () => {
  it("초성 힌트 → 순위 밖 → 정답 → 시작 순위 없음", () => {
    const summary = summarizeShare(solved([answer(2), guess("가", -1, 1), consonant], 2, ["consonant"]));
    const text = buildShareText({ gameDate: "2026-12-01", summary, link: LINK });
    expect(text).not.toMatch(/\d+위/);
  });

  it("흐름 기록이 없는 기존 저장 기록 → 흐름 없이 요약과 링크만", () => {
    const s = summarizeShare(solved([answer(2), guess("가", 150, 1)], 2, null));
    expect(s.flow).toBeNull();
    const text = buildShareText({ gameDate: "2026-12-01", summary: s, link: LINK });
    expect(text).not.toContain("150");
    expect(text).toContain(LINK);
  });
});

describe("긴 흐름 줄이기", () => {
  // 900, 890, ... 처럼 순위가 n개인 흐름
  const ranks = (n: number): FlowStep[] => [...Array.from({ length: n }, (_, i) => 900 - i * 10), "solved"];

  it("흐름의 순위가 10개 → 모두 보임", () => {
    expect(compactFlow(ranks(10))).toEqual(ranks(10));
  });

  it("흐름의 순위가 11개 이상 → 첫 순위, 생략 표시, 마지막 8개 순위, 끝", () => {
    const flow = [...ranks(14).slice(0, 13), { hint: 760 }, "solved"] as FlowStep[];
    expect(compactFlow(flow)).toEqual([900, "skip", 840, 830, 820, 810, 800, 790, 780, { hint: 760 }, "solved"]);
  });
});

describe("공유 텍스트와 링크", () => {
  const ORIGIN = "https://newmantle.kr";

  it("대결 모드 꺼짐 → 링크에 공유자 정보 없음, utm_content=brag", () => {
    const params = new URL(buildShareLink(ORIGIN)).searchParams;
    expect(params.get("utm_medium")).toBe("share");
    expect(params.get("utm_content")).toBe("brag");
    expect(params.has("sharer_type")).toBe(false);
    expect(params.has("sharer_id")).toBe(false);
  });

  it("어느 경우든 → 링크에 원래 id·게임 날짜·시도 횟수가 없고, 텍스트에 입력한 단어가 없음", () => {
    const game = solved(
      [answer(3), consonant, guess("바다거북", 105, 2), hint("사과나무숲", 113), guess("사과나무", 150, 1)],
      3,
      [150, { hint: 113 }, 105, "consonant"]
    );
    const link = buildShareLink(ORIGIN);
    const params = new URL(link).searchParams;
    expect(params.has("game_date")).toBe(false);
    expect(params.has("shared_attempts")).toBe(false);

    const text = buildShareText({ gameDate: "2026-12-01", summary: summarizeShare(game), link });
    expect(text).toContain(link);
    for (const w of game.submittedWords) expect(text).not.toContain(w.word);
  });
});
