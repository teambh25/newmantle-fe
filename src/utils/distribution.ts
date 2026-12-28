import type { DistributionBar } from "@/types/stats";

export const rangeLabel = ({ from, to }: DistributionBar) => (to === null ? `${from}번 이상` : `${from}~${to}번`);

/** 가장 긴 막대를 height로 맞춘 막대 높이(px). 한 명이라도 있는 구간은 보이게 한다 */
export function barHeights(bars: DistributionBar[], height: number): number[] {
  const max = Math.max(1, ...bars.map((b) => b.percent));
  return bars.map(({ percent }) => (percent === 0 ? 0 : Math.max(3, Math.round((height * percent) / max))));
}
