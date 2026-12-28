export type CalendarStatus = "SUCCESS_WITHOUT_HINT" | "SUCCESS_WITH_HINT" | "FAIL" | "OUTAGE";

export interface CalendarEntry {
  date: string;
  status: CalendarStatus;
}

export interface StatSummary {
  total_success_days: number;
  total_played_days: number;
  /** 0~100 퍼센트 */
  success_rate: number;
  current_streak: number;
  max_streak: number;
  avg_guess_when_correct: number;
  avg_hints_when_correct: number;
}

export interface StatOverviewResp {
  calendar: CalendarEntry[];
  summary: StatSummary;
}


/** 시도 횟수 구간 하나. to가 null이면 그 이상 전부 */
export interface DistributionBar {
  from: number;
  to: number | null;
  /** 맞힌 사람 중 이 구간의 비율 */
  percent: number;
}

export interface GuessDistribution {
  bars: DistributionBar[];
  my_bar_index: number;
}

/** 결과창 통계. null은 보여 줄 값이 없다는 뜻이다 */
export interface DailyResult {
  solve_order: number | null;
  top_percent: number | null;
  success_rate: number | null;
  distribution: GuessDistribution | null;
}
