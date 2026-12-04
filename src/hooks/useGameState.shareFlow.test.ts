// 로직: 공유 텍스트의 흐름을 게임 중에 기록 (docs/specs/share/plan.md 4, Dec-3, Dec-4, Dec-32, Dec-34, Dec-35)
import { describe, expect, it } from "vitest";
import { GAME_DATE, renderGame } from "@/test/gameHarness";

describe("흐름 기록", () => {
  it("500위 → 280위 → 150위 → 30위 → 정답 → 흐름은 500·280·150·30", async () => {
    const h = renderGame();
    await h.submit("가", 500);
    await h.submit("나", 280);
    await h.submit("다", 150);
    await h.submit("라", 30);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([500, 280, 150, 30]);
  });

  it("300위 → 400위 → 순위 밖 → 정답 → 최고 순위를 갱신하지 않은 입력은 흐름에 없음: 300", async () => {
    const h = renderGame();
    await h.submit("가", 300);
    await h.submit("나", 400);
    await h.submit("다", -1);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([300]);
  });

  it("순위 밖만 입력 → 정답 → 흐름은 비어 있음", async () => {
    const h = renderGame();
    await h.submit("가", -1);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([]);
  });

  it("150위 → 힌트 113위 → 105위 → 정답 → 150·힌트 113·105", async () => {
    const h = renderGame();
    await h.submit("가", 150);
    await h.hint();
    await h.submit("나", 105);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([150, { hint: 113 }, 105]);
  });

  it("초성 힌트 → 40위 → 정답 → 초성·40", async () => {
    const h = renderGame();
    await h.consonant();
    await h.submit("가", 40);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual(["consonant", 40]);
  });

  it("200위 → 초성 힌트 → 150위 → 40위 → 정답 → 200·초성·150·40", async () => {
    const h = renderGame();
    await h.submit("가", 200);
    await h.consonant();
    await h.submit("나", 150);
    await h.submit("다", 40);
    await h.submitAnswer();
    expect(h.game.shareFlow).toEqual([200, "consonant", 150, 40]);
  });

  it("200위 → 8위 → 포기 → 200·8", async () => {
    const h = renderGame();
    await h.submit("가", 200);
    await h.submit("나", 8);
    await h.giveUp();
    expect(h.game.shareFlow).toEqual([200, 8]);
  });

  it("정답 뒤 추가 입력 → 흐름에 반영되지 않음", async () => {
    const h = renderGame();
    await h.submit("가", 200);
    await h.submitAnswer();
    await h.submit("나", 5);
    expect(h.game.shareFlow).toEqual([200]);
  });

  it("포기 뒤 추가 입력 → 흐름에 반영되지 않음", async () => {
    const h = renderGame();
    await h.submit("가", 200);
    await h.giveUp();
    await h.submit("나", 5);
    expect(h.game.shareFlow).toEqual([200]);
  });

  it("150위 → 힌트 113위 → 105위 → 힌트로 받은 단어를 다시 입력 → 흐름은 받은 순서대로 150·힌트 113·105", async () => {
    const h = renderGame();
    await h.submit("가", 150);
    await h.hint();
    await h.submit("나", 105);
    await h.submit("힌트113");
    expect(h.game.shareFlow).toEqual([150, { hint: 113 }, 105]);
  });

  it("흐름을 기록하던 중 새로고침 → 흐름이 그대로 이어짐", async () => {
    const first = renderGame();
    await first.submit("가", 200);
    first.unmount();

    const h = renderGame();
    await h.submit("나", 80);
    expect(h.game.shareFlow).toEqual([200, 80]);
  });

  it("흐름 기록이 없는 기존 저장 기록 → 이후 제출·힌트도 기록하지 않음", async () => {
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
