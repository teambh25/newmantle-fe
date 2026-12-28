// 로직: 결과창에 보일 걸린 시간의 재료(첫 행동 시각, 끝난 시각)를 게임 기록에 남긴다
import { expect, it, vi } from "vitest";
import { renderGame } from "@/test/gameHarness";
import { KST_AFTERNOON, setClock } from "@/test/clock";
import { elapsedMs } from "@/utils/gameResult";

const MIN = 60_000;
const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);

it("힌트를 먼저 받고 단어를 낸 뒤 맞힘 → 힌트를 받은 때부터 잰다. 맞힌 뒤 단어를 더 내고 새로고침해도 그대로", async () => {
  setClock("Asia/Seoul", KST_AFTERNOON);
  const h = renderGame();
  await h.hint();
  pass(3 * MIN);
  await h.submit("사과", 500);
  pass(5 * MIN);
  await h.submitAnswer();
  expect(elapsedMs(h.game)).toBe(8 * MIN);

  pass(20 * MIN);
  await h.submit("바나나", 400);
  h.unmount();
  expect(elapsedMs(renderGame().game)).toBe(8 * MIN);
});

it("포기 → 포기한 때까지. 포기한 뒤 정답 단어를 내도 그대로", async () => {
  setClock("Asia/Seoul", KST_AFTERNOON);
  const h = renderGame();
  await h.submit("사과", 500);
  pass(7 * MIN);
  await h.giveUp();
  pass(MIN);
  await h.submit("바나나", 400);
  expect(elapsedMs(h.game)).toBe(7 * MIN);
});
