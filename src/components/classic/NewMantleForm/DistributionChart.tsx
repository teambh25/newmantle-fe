import type { GuessDistribution } from "@/types/stats";
import { barHeights, barLabel } from "@/utils/distribution";

const BAR_MAX = 84;

interface DistributionChartProps {
  distribution: GuessDistribution;
  /** 맞힌 사람이 적으면 null */
  topPercent: number | null;
  /** 막대가 자라나는 연출 */
  animate: boolean;
}

/** 맞힌 사람들의 시도 횟수 분포와 내 위치 */
export function DistributionChart({ distribution: { bars, my_bar_index: mine }, topPercent, animate }: DistributionChartProps) {
  const heights = barHeights(bars, BAR_MAX);
  // 양 끝 막대에서는 "상위 n%"가 창 밖으로 나가지 않게 막대 끝에 맞춘다
  const labelPosition =
    topPercent !== null && mine === 0 ? "left-0" : topPercent !== null && mine === bars.length - 1 ? "right-0" : "-translate-x-1/2";
  const labelStyle = labelPosition === "-translate-x-1/2" ? { left: `${((mine + 0.5) / bars.length) * 100}%` } : undefined;

  return (
    <div>
      <p className="mb-1 text-[13px] leading-[18px] text-gray-500 dark:text-zinc-400">맞힌 사람들의 시도 횟수</p>
      <div role="img" aria-label={`맞힌 사람들의 시도 횟수 분포. 내 위치는 ${barLabel(bars[mine])} 구간${topPercent === null ? "" : `, 상위 ${topPercent}%`}`}>
        <div className={`relative h-[22px] ${animate ? "motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-both motion-safe:delay-500 motion-safe:duration-300" : ""}`}>
          <span className={`absolute top-0 whitespace-nowrap text-sm font-bold text-blue-700 dark:text-blue-300 ${labelPosition}`} style={labelStyle}>
            {topPercent === null ? "나" : `상위 ${topPercent}%`}
          </span>
        </div>
        <div className="grid auto-cols-fr grid-flow-col gap-1 border-b border-gray-300 dark:border-zinc-600">
          {bars.map((bar, i) => (
            <div key={bar.from} className="flex flex-col items-center justify-end" style={{ height: BAR_MAX + 8 }}>
              {i === mine && <div className="w-px flex-1 bg-blue-600 dark:bg-blue-500" />}
              <div
                className={`w-full origin-bottom rounded-t ${i === mine ? "bg-blue-600 dark:bg-blue-500" : "bg-blue-200 dark:bg-[#33476b]"} ${animate ? "motion-safe:animate-grow-up" : ""}`}
                style={{ height: heights[i] }}
              />
            </div>
          ))}
        </div>
        {/* 폭 360px 폰에서 숫자끼리 붙지 않게 */}
        <div className="mt-[5px] grid auto-cols-fr grid-flow-col gap-1 text-center text-[10.5px] leading-4 min-[380px]:text-xs">
          {bars.map((bar, i) => (
            <span
              key={bar.from}
              className={`whitespace-nowrap ${i === mine ? "font-bold text-gray-900 dark:text-zinc-250" : "text-gray-500 dark:text-zinc-400"}`}
            >
              {barLabel(bar)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 통계를 기다리는 동안의 빈자리. 그래프가 나타날 때 버튼이 밀리지 않게 같은 높이를 둔다 */
export function DistributionPlaceholder() {
  return <div aria-hidden="true" style={{ height: 18 + 4 + 22 + BAR_MAX + 8 + 1 + 5 + 16 }} />;
}
