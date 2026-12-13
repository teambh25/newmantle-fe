// 단어 목록 순위 배지 단계
import { describe, expect, it } from "vitest";
import { getRankTier, OUT_OF_RANK_TIER } from "@/utils/rankTier";
import { HINT_LIMIT_RANK } from "@/utils/gameRules";

describe("순위 → 배지 단계", () => {
  it.each([
    [1, 1], [19, 1],
    [20, 2], [49, 2],
    [50, 3], [99, 3],
    [100, 4], [299, 4],
    [300, 5], [999, 5],
  ])("%i위 → %i단계", (rank, tier) => {
    expect(getRankTier(rank)).toBe(tier);
  });

  it("순위 밖(-1)은 1~5와 다른 단계", () => {
    expect(getRankTier(-1)).toBe(OUT_OF_RANK_TIER);
    expect([1, 2, 3, 4, 5]).not.toContain(OUT_OF_RANK_TIER);
  });

  it("힌트로 받을 수 있는 가장 가까운 순위(힌트 한계)는 1단계 밖", () => {
    expect(getRankTier(HINT_LIMIT_RANK - 1)).toBe(1);
    expect(getRankTier(HINT_LIMIT_RANK)).toBe(2);
  });
});
