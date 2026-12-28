// 로직: 결과창과 공유 이미지에 같이 쓰는 제목, 힌트 횟수, 걸린 시간
import { describe, expect, it } from "vitest";
import { elapsedMs, formatElapsed, hintCount, resultTitle, scoreText } from "./gameResult";

describe("제목", () => {
  it.each([
    ["맞힘, 순번 있음, 연속 3일 → 순번", { givenUp: false, solveOrder: 57, streak: 3 }, { kind: "order", order: 57 }],
    ["맞힘, 순번 없음, 연속 2일 → 연속 일수", { givenUp: false, solveOrder: null, streak: 2 }, { kind: "streak", days: 2 }],
    ["맞힘, 순번 없음, 연속 1일 → 기본 축하", { givenUp: false, solveOrder: null, streak: 1 }, { kind: "solved" }],
    ["맞힘, 순번 없음, 연속 0일 → 기본 축하", { givenUp: false, solveOrder: null, streak: 0 }, { kind: "solved" }],
    ["맞힘, 둘 다 못 받음 → 기본 축하", { givenUp: false, solveOrder: null, streak: null }, { kind: "solved" }],
    ["포기, 연속 일수 있음 → 포기 안내", { givenUp: true, solveOrder: null, streak: 5 }, { kind: "givenUp" }],
  ] as const)("%s", (_, input, expected) => {
    expect(resultTitle(input)).toEqual(expected);
  });
});

it("힌트 없음 / 초성만 / 일반 2회 / 일반 2회와 초성 → 0 / 1 / 2 / 3", () => {
  const count = (hintUsed: number, initialConsonantHintUsed: boolean) => hintCount({ hintUsed, initialConsonantHintUsed });
  expect([count(0, false), count(0, true), count(2, false), count(2, true)]).toEqual([0, 1, 2, 3]);
});

describe("성적 (excel)", () => {
  it.each([
    ["순번, 연속 3일, 상위 % → 순번과 상위 %", { solveOrder: 57, streak: 3, topPercent: 29 }, /^57번째.*상위 29%$/],
    ["순번만(50명 전) → 순번", { solveOrder: 7, streak: 1, topPercent: null }, /^7번째[^%]*$/],
    ["순번 없음, 연속 2일, 상위 % → 연속 일수와 상위 %", { solveOrder: null, streak: 2, topPercent: 29 }, /^2일.*상위 29%$/],
    ["순번 없음, 연속 1일, 상위 % → 상위 %", { solveOrder: null, streak: 1, topPercent: 29 }, /^상위 29%$/],
  ])("%s", (_, input, expected) => {
    expect(scoreText(input)).toMatch(expected);
  });

  it("통계를 못 받고 연속 1일 → 없음", () => {
    expect(scoreText({ solveOrder: null, streak: 1, topPercent: null })).toBeNull();
  });
});

describe("걸린 시간", () => {
  it("0초 / 59초 / 60초 / 59분 59초 / 60분 / 72분 30초 → 1초 / 59초 / 1분 / 59분 59초 / 1시간 / 1시간 12분", () => {
    const MIN = 60_000;
    expect([0, 59_000, MIN, 60 * MIN - 1000, 60 * MIN, 72.5 * MIN].map(formatElapsed)).toEqual([
      "1초",
      "59초",
      "1분",
      "59분 59초",
      "1시간",
      "1시간 12분",
    ]);
  });

  // 배포한 날 이미 끝낸 기록에는 끝난 시각이 없다. 배포 이틀 뒤 지워도 된다
  it("끝난 시각이 없는 기록 → 없음", () => {
    expect(elapsedMs({ firstActionAt: 1000, endedAt: null })).toBeNull();
  });

  it("아무것도 하지 않고 포기 → 0", () => {
    expect(elapsedMs({ firstActionAt: null, endedAt: 5000 })).toBe(0);
  });
});
