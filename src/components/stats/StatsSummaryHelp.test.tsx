// 화면 레벨: Radix 툴팁은 터치를 무시하므로, 모바일에서 "?"를 누르면 설명이 열리고 닫히는지 본다
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StatsSummaryHelp } from "./StatsSummaryHelp";

describe("통계 요약 계산 기준 설명", () => {
  it("\"?\"를 손가락으로 누르면 설명 툴팁이 뜨고, 다시 누르면 닫힘", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(<StatsSummaryHelp />);

    const help = screen.getByRole("button", { name: "요약 계산 기준" });
    await user.pointer({ keys: "[TouchA]", target: help });

    expect(await screen.findByRole("tooltip")).toBeInTheDocument();

    await user.pointer({ keys: "[TouchA]", target: help });

    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
