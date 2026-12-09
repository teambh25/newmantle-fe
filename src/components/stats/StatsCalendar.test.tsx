// 화면 레벨: 서버 캘린더에 오늘 기록이 있는지에 따라 오늘 칸 말풍선을 띄우고, PC는 6개월·모바일은 3개월씩 넘겨 본다
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setClock } from "@/test/clock";
import { calendarRange } from "@/utils/statsCalendar";
import { StatsCalendar } from "./StatsCalendar";

describe("통계 캘린더 오늘 말풍선", () => {
  it("서버 캘린더에 오늘 기록이 없음 → 말풍선이 보이고, 누르면 오늘 게임(홈)으로 감", () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    render(<StatsCalendar calendar={[{ date: "2026-12-07", status: "SUCCESS_WITHOUT_HINT" }]} range={calendarRange()} />);

    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
  });

  it("서버 캘린더에 오늘 기록이 있음(실패) → 말풍선 없음", () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    render(<StatsCalendar calendar={[{ date: "2026-12-08", status: "FAIL" }]} range={calendarRange()} />);

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("서버 캘린더에 오늘 기록이 없고 말풍선이 보임 → 닫기를 누르면 말풍선이 사라짐", async () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    const user = userEvent.setup();
    render(<StatsCalendar calendar={[]} range={calendarRange()} />);

    await user.click(screen.getByRole("button", { name: "말풍선 닫기" }));

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("모바일, 서버 캘린더에 오늘 기록이 없음 → 3개월씩 넘겨 1년 전까지 가면 이전 버튼이 없고, 다음으로 돌아오면 말풍선이 다시 보임", async () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    const user = userEvent.setup();
    render(<StatsCalendar calendar={[]} range={calendarRange()} />);
    // 넘길 수 있는 쪽 버튼만 있다
    expect(screen.queryByRole("button", { name: "다음 기간" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "이전 기간" }));
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "다음 기간" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "이전 기간" }));
    await user.click(screen.getByRole("button", { name: "이전 기간" }));
    expect(screen.queryByRole("button", { name: "이전 기간" })).toBeNull();

    for (let k = 0; k < 3; k++) await user.click(screen.getByRole("button", { name: "다음 기간" }));
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: "다음 기간" })).toBeNull();
  });

  it("PC, 서버 캘린더에 오늘 기록이 없음 → 6개월씩이라 이전을 한 번 누르면 더 이전 버튼이 없음", async () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(min-width: 640px)",
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }));
    const user = userEvent.setup();
    render(<StatsCalendar calendar={[]} range={calendarRange()} />);

    await user.click(screen.getByRole("button", { name: "이전 기간" }));
    expect(screen.queryByRole("button", { name: "이전 기간" })).toBeNull();
  });
});

describe("통계 캘린더 칸 툴팁", () => {
  it("서버 캘린더에 12월 7일이 노힌트 정답 → 12월 7일 칸을 손가락으로 누르면 그 날짜의 툴팁이 뜨고, 다시 누르면 닫힘", async () => {
    setClock("Asia/Seoul", "2026-12-08T05:00:00Z");
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const { container } = render(
      <StatsCalendar calendar={[{ date: "2026-12-07", status: "SUCCESS_WITHOUT_HINT" }]} range={calendarRange()} />,
    );

    // 칸에는 접근 가능한 이름이 없어 날짜 속성으로 찾는다
    const cell = container.querySelector('[data-date="2026-12-07"]')!;
    await user.pointer({ keys: "[TouchA]", target: cell });

    expect(await screen.findByRole("tooltip")).toHaveTextContent("2026-12-07");

    await user.pointer({ keys: "[TouchA]", target: cell });

    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

