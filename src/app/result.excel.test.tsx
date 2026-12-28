// 화면 레벨: excel 결과 블록에 무엇이 보이는지, 통계가 늦거나 없을 때, 이미지 공유 연결
// 성적 줄을 고르는 규칙은 src/utils/gameResult.test.ts, 조회 규칙은 src/hooks/useDailyResult.test.ts,
// 기기마다 이미지를 전하는 방법은 classic의 ShareImage.test.tsx
import { beforeEach, describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY } from "@/utils/progressViewTooltip";
import { ANSWER, gameServer } from "@/test/fakeGameServer";
import { asTouchDevice } from "@/test/device";
import { fakeCanvas } from "@/test/canvas";
import { amplitudeEvents } from "@/test/gameHarness";

beforeEach(() => {
  localStorage.setItem("newmantle-ui-theme", "excel");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.excel, "1");
});

const input = () => screen.getByRole("textbox");
async function open() {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  const view = render(<Home />);
  await waitFor(() => expect(input()).toBeEnabled());
  return { user, ...view };
}
async function solve() {
  const view = await open();
  await view.user.type(input(), `${ANSWER.word}{Enter}`);
  await screen.findByRole("button", { name: /이미지/ });
  return view;
}
async function giveUp() {
  const view = await open();
  await view.user.click(screen.getByRole("button", { name: "포기" }));
  await view.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /^포기/ }));
  await screen.findByRole("button", { name: /이미지/ });
  return view;
}

const chart = () => screen.queryByRole("img", { name: /시도 횟수 분포/ });
/** 시트 행은 표 역할이 없어 항목 칸 글자로 행을 찾는다 */
const row = (label: string) => screen.queryByText(label, { selector: ".excel-row > *" })?.closest(".excel-row") ?? null;

describe("excel 결과", () => {
  it("맞힘 → 정답 옆 정답률, 기록, 성적, 공유 둘과 피드백, 상위 %가 있는 시도 횟수 분포", async () => {
    gameServer.setStreak(3);
    await solve();
    await waitFor(() => expect(chart()).toBeInTheDocument());
    expect(gameServer.count("daily")).toBe(1);
    expect(row("정답")).toHaveTextContent(new RegExp(`${ANSWER.word}.*81%`));
    expect(row("기록")).toHaveTextContent(/1회.*힌트.*\d초/);
    expect(row("성적")).toHaveTextContent(/3일/);
    expect(row("성적")).not.toHaveTextContent(/29%/);
    expect(chart()!.closest(".excel-row")).toHaveTextContent(/29%/);
    const buttons = within(row("기타") as HTMLElement).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual([
      expect.stringMatching(/이미지/),
      expect.stringMatching(/텍스트/),
      expect.stringMatching(/피드백/),
    ]);
  });

  it("포기 → 정답과 정답률, 기록은 있고 성적과 분포는 없다", async () => {
    gameServer.setDaily({ top_percent: null, distribution: null });
    await giveUp();
    await waitFor(() => expect(row("정답")).toHaveTextContent(/81%/));
    expect(row("기록")).toBeInTheDocument();
    expect(row("성적")).not.toBeInTheDocument();
    expect(chart()).not.toBeInTheDocument();
  });

  it("통계 조회 실패 → 성적과 분포가 빠지고 공유할 수 있다", async () => {
    gameServer.failNext("daily");
    await solve();
    await waitFor(() => expect(row("성적")).not.toBeInTheDocument());
    expect(chart()).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /이미지/ })).toBeEnabled();
  });

  it("맞힌 뒤 새로고침 → 통계를 다시 받아 보여 준다", async () => {
    const view = await solve();
    await waitFor(() => expect(chart()).toBeInTheDocument());
    view.unmount();
    await open();
    await waitFor(() => expect(chart()).toBeInTheDocument());
    expect(gameServer.count("daily")).toBe(2);
  });

  it("터치 기기, 공유 시트가 없음 → 이미지 공유 → 이미지가 화면에 뜬다", async () => {
    asTouchDevice();
    fakeCanvas();
    const { user } = await solve();
    await user.click(screen.getByRole("button", { name: /이미지/ }));
    expect(await screen.findByRole("img", { name: /공유 이미지/ })).toBeInTheDocument();
    expect(amplitudeEvents("Result Shared")).toEqual([expect.objectContaining({ format: "image", method: "image_view" })]);
  });
});
