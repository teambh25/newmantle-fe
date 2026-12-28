import type { GuessDistribution } from "@/types/stats";
import { barHeights, rangeLabel } from "@/utils/distribution";

const BAR_MAX = 84;
/** 가장 긴 막대 위에도 "나"가 들어가는 높이 */
const PLOT_HEIGHT = BAR_MAX + 20;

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
  const fadeIn = animate
    ? "motion-safe:animate-in motion-safe:fade-in motion-safe:fill-mode-both motion-safe:delay-500 motion-safe:duration-300"
    : "";

  return (
    <div>
      <div className="flex h-5 items-center justify-between text-sm">
        <p className="text-gray-900 dark:text-zinc-250">시도 횟수</p>
        {/* 막대 위에 두면 옆 막대가 더 높을 때 겹친다 */}
        {topPercent !== null && (
          <p className={`text-blue-700 dark:text-blue-300 ${fadeIn}`}>상위 {topPercent}%</p>
        )}
      </div>
      <div role="img" aria-label={`맞힌 사람들의 시도 횟수 분포. 내 위치는 ${rangeLabel(bars[mine])} 구간`}>
        <div className="grid auto-cols-fr grid-flow-col gap-1 border-b border-gray-300 dark:border-zinc-600">
          {bars.map((bar, i) => (
            <div key={bar.from} className="flex flex-col items-center justify-end" style={{ height: PLOT_HEIGHT }}>
              {i === mine && <span className={`text-xs font-bold leading-[18px] text-blue-700 dark:text-blue-300 ${fadeIn}`}>나</span>}
              <div
                className={`w-full origin-bottom rounded-t ${i === mine ? "bg-blue-600 dark:bg-blue-500" : "bg-blue-200 dark:bg-[#33476b]"} ${animate ? "motion-safe:animate-grow-up" : ""}`}
                style={{ height: heights[i] }}
              />
            </div>
          ))}
        </div>
        {/* 막대 사이에 경계 숫자를 적는다. 막대 아래에 끝 숫자만 적으면 누적으로 읽힌다 */}
        <div className="grid h-5 auto-cols-fr grid-flow-col gap-1 text-xs leading-4">
          {bars.map(({ from, to }) => (
            <div key={from} className="relative">
              {to !== null && (
                <span className="absolute left-[calc(100%+2px)] flex -translate-x-1/2 flex-col items-center text-gray-500 before:h-1 before:w-px before:bg-gray-300 dark:text-zinc-400 dark:before:bg-zinc-600">
                  {to}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 통계를 기다리는 동안의 빈자리. 그래프가 나타날 때 버튼이 밀리지 않게 같은 높이를 둔다 */
export function DistributionPlaceholder() {
  return <div aria-hidden="true" style={{ height: 20 + PLOT_HEIGHT + 1 + 20 }} />;
}
