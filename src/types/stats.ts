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

