import type { DistributionBar } from "@/types/stats";

/** 폭이 좁아 구간은 끝 숫자만 적는다. 마지막 구간은 시작 숫자 */
export const barLabel = ({ from, to }: DistributionBar) => (to === null ? `${from}~` : `~${to}`);

/** 가장 긴 막대를 height로 맞춘 막대 높이(px). 한 명이라도 있는 구간은 보이게 한다 */
export function barHeights(bars: DistributionBar[], height: number): number[] {
  const max = Math.max(1, ...bars.map((b) => b.percent));
  return bars.map(({ percent }) => (percent === 0 ? 0 : Math.max(3, Math.round((height * percent) / max))));
}
