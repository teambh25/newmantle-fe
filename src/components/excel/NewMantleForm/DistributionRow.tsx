import type { GuessDistribution } from "@/types/stats";
import { barHeights, rangeLabel } from "@/utils/distribution";

const BAR_MAX = 80;
/** 가장 긴 막대 위에도 "나"가 들어가는 높이 */
const PLOT_HEIGHT = BAR_MAX + 20;

interface DistributionRowProps {
  rowNumber: number;
  /** null이면 기다리는 중. 값이 와도 아래 표가 밀리지 않게 자리만 둔다 */
  distribution: GuessDistribution | null;
  /** 맞힌 사람이 적으면 null */
  topPercent: number | null;
}

/** 맞힌 사람들의 시도 횟수 분포와 내 위치: 엑셀 세로 막대 차트 */
export function DistributionRow({ rowNumber, distribution, topPercent }: DistributionRowProps) {
  return (
    <div className="excel-row">
      <div className="sheet-cell-header">{rowNumber}</div>
      <div className="col-span-4 bg-white p-3">
        <div className="mx-auto h-[172px] max-w-[440px] border border-[#d4d4d4] px-4 pt-3">
          {distribution && <Chart {...distribution} topPercent={topPercent} />}
        </div>
      </div>
    </div>
  );
}

function Chart({ bars, my_bar_index: mine, topPercent }: GuessDistribution & { topPercent: number | null }) {
  const heights = barHeights(bars, BAR_MAX);
  return (
    <>
      <div className="mb-2 flex justify-between text-sm leading-5">
        <p className="text-gray-700">시도 횟수</p>
        {topPercent !== null && <p className="text-[#217346]">상위 {topPercent}%</p>}
      </div>
      <div role="img" aria-label={`맞힌 사람들의 시도 횟수 분포. 내 위치는 ${rangeLabel(bars[mine])} 구간`}>
        <div className="grid auto-cols-fr grid-flow-col gap-1.5 border-b border-[#bfbfbf] bg-[repeating-linear-gradient(to_top,transparent_0_32px,#ececec_32px_33px)]">
          {bars.map((bar, i) => (
            <div key={bar.from} className="flex flex-col items-center justify-end" style={{ height: PLOT_HEIGHT }}>
              {i === mine && <span className="text-xs font-bold leading-[18px] text-[#217346]">나</span>}
              <div className={`w-full ${i === mine ? "bg-[#217346]" : "bg-[#c6e0b4]"}`} style={{ height: heights[i] }} />
            </div>
          ))}
        </div>
        {/* 막대 사이에 경계 숫자를 적는다. 막대 아래에 끝 숫자만 적으면 누적으로 읽힌다 */}
        <div className="grid auto-cols-fr grid-flow-col gap-1.5 pt-1 text-xs leading-4 text-gray-500">
          {bars.map(({ from, to }) => (
            <div key={from} className="relative">
              {to !== null && <span className="absolute left-[calc(100%+3px)] -translate-x-1/2">{to}</span>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
