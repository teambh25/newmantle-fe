// 로직: 공유 이미지의 플레이 기록 곡선. 높이는 0(순위 밖)~1(정답), 가로는 0(시작)~1(끝)
import { describe, expect, it } from "vitest";
import type { ShareFlowEntry } from "@/hooks/useGameState";
import { MAX_POINTS, playCurve } from "./playCurve";

/** 시작점과 끝점을 뺀, 단어로 그린 점의 높이 */
const wordHeights = (flow: ShareFlowEntry[]) => playCurve(flow, "solved").points.slice(1, -1).map((p) => p.y);

it("순위 밖 / 999위 / 100위 / 1위 → 순위가 높을수록 높고, 순위 밖이 가장 낮고, 정답보다는 낮다", () => {
  const [out, r999, r100, r1] = wordHeights([-1, 999, 100, 1, "answer"]);
  expect(out).toBe(0);
  expect(r999).toBeGreaterThan(out);
  expect(r100).toBeGreaterThan(r999);
  expect(r1).toBeGreaterThan(r100);
  expect(r1).toBeLessThan(1);
});

it("입력이 구간 수보다 적음 → 입력마다 한 점", () => {
  expect(wordHeights([500, -1, 280, "answer"])).toHaveLength(3);
});

it("입력이 구간 수보다 많음 → 묶은 구간마다 가장 높은 순위로 한 점", () => {
  const flow: ShareFlowEntry[] = Array.from({ length: MAX_POINTS * 2 }, () => -1);
  flow[2] = 500;
  flow[3] = 10; // 둘째 구간
  const heights = wordHeights([...flow, "answer"]);
  expect(heights).toHaveLength(MAX_POINTS);
  expect(heights[1]).toBe(wordHeights([10, "answer"])[0]);
  expect(heights.filter((y) => y > 0)).toHaveLength(1);
});

it("정답 / 포기 → 끝점이 가장 높은 곳 / 마지막 높이 그대로", () => {
  const solved = playCurve([500, 100, "answer"], "solved").points;
  const givenUp = playCurve([500, 100], "givenUp").points;
  expect(solved.at(-1)).toEqual({ x: 1, y: 1 });
  expect(givenUp.at(-1)).toEqual({ x: 1, y: givenUp.at(-2)!.y });
});

describe("힌트 표시", () => {
  it("힌트 2개를 이어서, 떨어진 곳에서 초성 → 받은 자리에 힌트 점 하나와 초성 점 하나", () => {
    const { marks } = playCurve([500, { hint: 400 }, { hint: 300 }, 280, "consonant", 100, "answer"], "solved");
    expect(marks.map((m) => m.kind)).toEqual(["hint", "consonant"]);
    expect(marks[0].x).toBeLessThan(marks[1].x);
  });

  it("점은 곡선 위에 있다: 앞뒤 점 높이 사이", () => {
    const { points, marks } = playCurve([500, { hint: 400 }, 20, "answer"], "solved");
    expect(marks[0].y).toBeGreaterThan(points[1].y);
    expect(marks[0].y).toBeLessThan(points[2].y);
  });
});

it("단어 없이 포기 / 첫 단어로 정답 → 끝점이 있다", () => {
  expect(playCurve([], "givenUp").points.at(-1)).toEqual({ x: 1, y: 0 });
  expect(playCurve(["answer"], "solved").points.at(-1)).toEqual({ x: 1, y: 1 });
});
