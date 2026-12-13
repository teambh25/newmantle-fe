// 단어 목록 순위 배지 단계 (docs/archive/ui/word-list/plan.md 2)
import { HINT_LIMIT_RANK } from "@/utils/gameRules";

export type RankTier = 1 | 2 | 3 | 4 | 5 | 0;

/** 순위 밖(-1) */
export const OUT_OF_RANK_TIER = 0;

/**
 * 각 단계의 마지막 순위. 1단계는 힌트로 받을 수 있는 가장 가까운 순위(힌트 한계 20위)보다 가까운 순위만.
 * 나머지도 한 칸씩 당겨 게이지 눈금 20·50·100·300이 모두 "N위 안으로 들어가는 자리"가 된다
 */
const TIER_MAX_RANKS = [HINT_LIMIT_RANK - 1, 49, 99, 299] as const;

/** 가장 먼 순위 (서버 순위 1~999) */
export const MAX_RANK = 999;

/** 1~5단계의 [첫 순위, 마지막 순위] */
export function getTierRange(tier: Exclude<RankTier, 0>): [number, number] {
  const lo = tier === 1 ? 1 : TIER_MAX_RANKS[tier - 2] + 1;
  const hi = tier === 5 ? MAX_RANK : TIER_MAX_RANKS[tier - 1];
  return [lo, hi];
}

export function getRankTier(rank: number): RankTier {
  if (rank < 1) return OUT_OF_RANK_TIER;
  const i = TIER_MAX_RANKS.findIndex((max) => rank <= max);
  return (i === -1 ? 5 : i + 1) as RankTier;
}
