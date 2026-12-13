// 화면 레벨: 다크 모드 버튼과 공통 오른쪽 상단바 (docs/specs/dark-mode)
// 다크 여부 규칙은 src/utils/darkMode.test.ts에서 본다. 여기서는 버튼·저장·<html> 클래스·사용자 속성만 본다
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import * as amplitude from "@amplitude/analytics-browser";
import Home from "./page";
import RulePage from "./rule/page";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY } from "@/utils/progressViewTooltip";
import { userProperties } from "@/test/gameHarness";

const DARK_MODE_KEY = "newmantle-dark-mode";
const html = () => document.documentElement;
const darkButton = () => screen.queryByRole("button", { name: "다크 모드" });

beforeEach(() => {
  html().classList.remove("dark");
  // 첫 방문 모달·말풍선은 끝난 상태
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.excel, "1");
});

async function renderHome() {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<Home />);
  await waitFor(() => expect(screen.getAllByRole("textbox")[0]).toBeEnabled());
  return user;
}

async function chooseTheme(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("button", { name: "설정" }));
  await user.click(screen.getByRole("radio", { name }));
}

describe("다크 모드 버튼", () => {
  // 다크 모드를 공개하기 전까지 건너뛴다 (DARK_MODE_RELEASED)
  it.skip("classic 메인에서 라이트 → 버튼을 누르면 dark가 붙고 다크로 저장, 다시 누르면 빠지고 라이트로 저장", async () => {
    const user = await renderHome();
    expect(html()).not.toHaveClass("dark");

    await user.click(darkButton()!);
    expect(html()).toHaveClass("dark");
    expect(localStorage.getItem(DARK_MODE_KEY)).toBe("dark");

    await user.click(darkButton()!);
    expect(html()).not.toHaveClass("dark");
    expect(localStorage.getItem(DARK_MODE_KEY)).toBe("light");
  });

  it("classic 메인에서 다크 → UI 테마를 excel로 바꾸면 dark가 빠지고 버튼이 없다. classic으로 돌아오면 다시 붙는다", async () => {
    localStorage.setItem(DARK_MODE_KEY, "dark");
    const user = await renderHome();
    await waitFor(() => expect(html()).toHaveClass("dark"));

    await chooseTheme(user, "엑셀");
    await waitFor(() => expect(html()).not.toHaveClass("dark"));
    expect(darkButton()).not.toBeInTheDocument();

    await chooseTheme(user, "기본");
    await waitFor(() => expect(html()).toHaveClass("dark"));
  });

  // 다크 모드를 공개하기 전까지 건너뛴다 (DARK_MODE_RELEASED)
  it.skip("규칙 페이지에서 라이트 → 버튼을 누르면 dark가 붙고 다크로 저장", async () => {
    const user = userEvent.setup();
    render(<RulePage />);
    await user.click(await screen.findByRole("button", { name: "다크 모드" }));
    expect(html()).toHaveClass("dark");
    expect(localStorage.getItem(DARK_MODE_KEY)).toBe("dark");
  });
});

describe("오른쪽 상단바", () => {
  it("다크 모드 버튼은 숨겨져 있다", async () => {
    await renderHome();
    expect(darkButton()).not.toBeInTheDocument();
  });


  it("규칙 페이지를 열면 상단바의 규칙 버튼만 지금 페이지로 표시된다", async () => {
    render(<RulePage />);
    expect(await screen.findByRole("link", { name: "게임 규칙" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "통계" })).not.toHaveAttribute("aria-current");
  });
});

describe("다크 모드 사용자 속성", () => {
  it("다크 모드를 공개하기 전에는 페이지를 열어도 다크 모드 속성을 보내지 않는다", async () => {
    await renderHome();
    expect(userProperties().some((p) => "dark_mode" in p || "dark_mode_chosen" in p)).toBe(false);
  });


  // 다크 모드를 공개하기 전까지 건너뛴다 (DARK_MODE_RELEASED)
  it.skip("페이지를 열면 다크 모드 값과 고른 적 있는지를 보낸다", async () => {
    await renderHome();
    expect(userProperties()).toContainEqual(
      expect.objectContaining({ dark_mode: "light", dark_mode_chosen: false })
    );
  });

  // 다크 모드를 공개하기 전까지 건너뛴다 (DARK_MODE_RELEASED)
  it.skip("다크 모드 버튼을 누르면 바뀐 값과 고른 적 있음을 보내고 이벤트는 보내지 않는다", async () => {
    const user = await renderHome();
    const tracked = vi.mocked(amplitude.track).mock.calls.length;

    await user.click(darkButton()!);
    expect(userProperties().at(-1)).toEqual({ dark_mode: "dark", dark_mode_chosen: true });
    expect(vi.mocked(amplitude.track).mock.calls.length).toBe(tracked);
  });
});
