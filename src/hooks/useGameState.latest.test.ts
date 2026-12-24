// 로직 레벨: 방금 입력 칸에 보일 단어 저장
import { describe, expect, it } from "vitest";
import { GAME_DATE, renderGame } from "@/test/gameHarness";
import { ANSWER } from "@/test/fakeGameServer";

describe("방금 입력 단어 저장", () => {
  it("새 단어·다시 내기·힌트·초성·포기를 차례로 함 → 행동마다 방금 입력 단어와 다시 냈는지가 저장되고, 새로고침해도 그대로", async () => {
    const first = renderGame();
    const seen: unknown[] = [];
    const step = async (act: Promise<unknown>) => {
      await act;
      seen.push(first.game.latest);
    };
    await step(first.submit("사과", 300));
    await step(first.submit("사과"));
    await step(first.hint());
    const hintWord = first.game.submittedWords[0].word;
    await step(first.submit("사과"));
    await step(first.consonant());
    const consonant = first.game.submittedWords[0].word;
    await step(first.submit("바나나", 500));
    await step(first.submit("사과"));
    expect(seen).toEqual([
      { word: "사과", repeat: false },
      { word: "사과", repeat: true },
      { word: hintWord, repeat: false },
      { word: "사과", repeat: true },
      { word: consonant, repeat: false },
      { word: "바나나", repeat: false },
      { word: "사과", repeat: true },
    ]);
    first.unmount();

    const h = renderGame();
    expect(h.game.latest).toEqual({ word: "사과", repeat: true });
    await h.giveUp();
    expect(h.game.latest).toEqual({ word: ANSWER.word, repeat: false });
  });

  it("저장된 방금 입력 값이 없거나 형식이 틀림 → 없는 것으로", () => {
    for (const latest of [undefined, "사과", { word: "사과" }, { word: 1, repeat: true }]) {
      localStorage.setItem(
        "newmantle_game_data",
        JSON.stringify({
          submittedWords: [{ word: "사과", similarity: 50, rank: 200, attempt: 1, correct: false }],
          attempts: 1,
          solvedAttempts: null,
          gameCompleted: false,
          lastPlayedDate: GAME_DATE,
          hintUsed: 0,
          givenUp: false,
          initialConsonantHintUsed: false,
          firstActionAt: null,
          shareFlow: [200],
          latest,
        })
      );
      const h = renderGame();
      expect(h.game.latest).toBeNull();
      h.unmount();
    }
  });
});
