// 통계 캘린더 잔디 범위: 서버 조회 범위와 캘린더 칸이 같이 쓴다
import { describe, expect, it } from "vitest";
import { setClock } from "@/test/clock";
import { calendarRange } from "./statsCalendar";

describe("캘린더 범위", () => {
  it("KST 오늘 2026-12-08(화) → 2025-12-14(일)부터 2026-12-08까지 52열", () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    const range = calendarRange();

    expect(range.startDate).toBe("2025-12-14");
    expect(range.today).toBe("2026-12-08");
    expect(range.weeks).toHaveLength(52);
    expect(range.weeks[0]).toEqual([
      "2025-12-14", "2025-12-15", "2025-12-16", "2025-12-17", "2025-12-18", "2025-12-19", "2025-12-20",
    ]);
    expect(range.weeks[51]).toEqual(["2026-12-06", "2026-12-07", "2026-12-08"]);
  });

  it("KST 오늘이 토요일(2026-12-12) → 마지막 열이 일~토 7칸으로 참", () => {
    setClock("Asia/Seoul", "2026-12-12T05:00:00Z");
    const { weeks } = calendarRange();

    expect(weeks.at(-1)).toEqual([
      "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12",
    ]);
  });

  it("KST 오늘이 일요일(2026-12-13) → 마지막 열에 오늘 한 칸만 있음", () => {
    setClock("Asia/Seoul", "2026-12-13T05:00:00Z");
    const { weeks } = calendarRange();

    expect(weeks.at(-1)).toEqual(["2026-12-13"]);
  });

  it("기기 시간대가 UTC(12/7 16:00), KST로는 12/8 → 2026-12-08로 끝남", () => {
    setClock("UTC", "2026-12-07T16:00:00Z");
    const range = calendarRange();

    expect(range.today).toBe("2026-12-08");
    expect(range.weeks.at(-1)?.at(-1)).toBe("2026-12-08");
  });
});

