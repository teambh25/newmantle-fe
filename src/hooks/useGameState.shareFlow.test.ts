// 로직: 스파크라인 재료인 흐름 기록을 게임 중에 쌓는다. 그리는 규칙은 src/utils/shareText.test.ts
import { describe, expect, it } from "vitest";
import { GAME_DATE, renderGame } from "@/test/gameHarness";

describe("흐름 기록", () => {
  it("500위 → 순위 밖 → 280위 → 정답 → 기록은 500·순위 밖·280·정답", async () => {
    const h = renderGame();
    await h.submit("가", 500);
    await h.submit("나", -1);
    await h.submit("다", 280);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([500, -1, 280, "answer"]);
  });

  it("150위 → 힌트 113위 → 초성 힌트 → 105위 → 정답 → 기록은 받은 순서대로 150·힌트·초성·105·정답", async () => {
    const h = renderGame();
    await h.submit("가", 150);
    await h.hint();
    await h.consonant();
    await h.submit("나", 105);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([150, { hint: 113 }, "consonant", 105, "answer"]);
  });

  it("이미 낸 단어를 다시 입력 → 기록에 더해지지 않음", async () => {
    const h = renderGame();
    await h.submit("가", 150);
    await h.hint();
    await h.submit("가");
    await h.submit("힌트113");
    expect(h.game.shareFlow).toEqual([150, { hint: 113 }]);
  });

  it("정답 뒤 추가 입력 → 기록과 시도 횟수에 반영되지 않음", async () => {
    const h = renderGame();
    await h.submit("가", 200);
    await h.submitAnswer();
    await h.submit("나", 5);
    expect(h.game.shareFlow).toEqual([200, "answer"]);
    expect(h.game.solvedAttempts).toBe(2);
  });

  it("포기 뒤 추가 입력 → 기록과 시도 횟수에 반영되지 않음", async () => {
    const h = renderGame();
    await h.submit("가", 200);
    await h.giveUp();
    await h.submit("나", -1);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([200]);
    expect(h.game.solvedAttempts).toBe(1);
  });

  it("기록하던 중 새로고침 → 기록이 그대로 이어짐", async () => {
    const first = renderGame();
    await first.submit("가", 200);
    first.unmount();

    const h = renderGame();
    await h.submit("나", -1);
    expect(h.game.shareFlow).toEqual([200, -1]);
  });

  // 배포 시점에 진행 중이던 오늘·어제 게임만 해당한다. 배포 이틀 뒤 지워도 된다
  it("흐름 기록 필드가 없는 저장 기록 → 이후 제출·힌트도 기록하지 않음", async () => {
    localStorage.setItem(
      "newmantle_game_data",
      JSON.stringify({
        submittedWords: [{ word: "가", similarity: 50, rank: 200, attempt: 1, correct: false }],
        attempts: 1,
        solvedAttempts: null,
        gameCompleted: false,
        lastPlayedDate: GAME_DATE,
        hintUsed: 0,
        givenUp: false,
        initialConsonantHintUsed: false,
        firstActionAt: null,
      })
    );
    const h = renderGame();
    await h.submit("나", 80);
    await h.hint();
    expect(h.game.shareFlow).toBeNull();
  });
});
