import { addDays, differenceInCalendarDays, format, startOfWeek, subWeeks } from "date-fns";
import { getKSTToday } from "./date";

const WEEKS = 52;

export interface CalendarRange {
  startDate: string;
  /** KST 오늘. 마지막 칸의 날짜다 */
  today: string;
  /** 열(주)마다 일요일부터의 날짜. 마지막 열은 오늘에서 끝난다 */
  weeks: string[][];
}

/** 캘린더 칸과 서버 조회가 같이 쓰는 범위. 오늘(KST)이 든 주를 포함해 일요일 시작 52주(6개월씩 두 화면) */
export function calendarRange(now: Date = new Date()): CalendarRange {
  const today = getKSTToday(now);
  const start = subWeeks(startOfWeek(today, { weekStartsOn: 0 }), WEEKS - 1);
  const days = differenceInCalendarDays(today, start) + 1;

  const weeks: string[][] = [];
  for (let i = 0; i < days; i++) {
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1].push(format(addDays(start, i), "yyyy-MM-dd"));
  }
  return { startDate: weeks[0][0], today: format(today, "yyyy-MM-dd"), weeks };
}
