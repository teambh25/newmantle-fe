// 화면 레벨: excel 기록 표 정렬 (머리줄·리본 메뉴). 어떤 순서로 둘지는 로직(src/utils/board.test.ts)
// 문구는 검증하지 않는다. 요소는 역할과 접근 가능한 이름으로 찾는다.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "@/app/page";
import { getKSTDateString } from "@/utils/date";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY } from "@/utils/progressViewTooltip";
import type { SubmittedWord } from "@/utils/api";

// 메인 화면 헤더·설정 메뉴가 쓰는 Supabase (비로그인)
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: null } }),
      signOut: async () => ({ error: null }),
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: null }) }) }),
    }),
  }),
}));

const SORT_KEY = "newmantle-history-sort";

function word(i: number, rank: number): SubmittedWord {
  return { word: `단어${i}`, similarity: 10, rank, attempt: i, correct: false };
}

// 낸 순서(1→2→3)와 순위순(2→3→1)이 다르다. 방금 낸 단어는 단어3
beforeEach(() => {
  localStorage.setItem("newmantle-ui-theme", "excel");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.excel, "1");
  const words = [word(3, 200), word(2, 100), word(1, 300)];
  localStorage.setItem(
    "newmantle_game_data",
    JSON.stringify({ submittedWords: words, attempts: 3, lastPlayedDate: getKSTDateString() }),
  );
});

const RANK_ORDER = ["단어2", "단어3", "단어1"];
const RECENT_ORDER = ["단어3", "단어2", "단어1"];

async function renderExcelHome() {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<Home />);
  await waitFor(() => expect(screen.getByRole("textbox")).toBeEnabled());
  await waitFor(() => expect(sortButton("시도")).toBeInTheDocument());
  return user;
}

const sortButton = (name: "시도" | "순위" | "유사도") => screen.getByRole("button", { name });

// excel 시트 행은 표 역할이 없어서 머리줄 행 다음 행들을 차례로 읽는다
const headerRow = () => sortButton("시도").closest(".excel-row")!;
function historyRows(): Element[] {
  const rows: Element[] = [];
  for (let r = headerRow().nextElementSibling; r; r = r.nextElementSibling) {
    if (r.children[2]?.textContent) rows.push(r);
  }
  return rows;
}
const tableWords = () => historyRows().map((r) => r.children[2].textContent);
/** 이름 상자의 선택된 셀 주소 */
const cellAddress = () => screen.getByText(/^[AB]\d+$/).textContent;
const rowNumberOf = (w: string) => historyRows().find((r) => r.children[2].textContent === w)!.children[0].textContent;

const sortMenuButton = () => screen.getByRole("button", { name: "Sort & Filter" });
const sortMenu = () => screen.queryByRole("menu");

describe("excel 기록 표 정렬", () => {
  it("기록순이 저장되어 있으면 excel 기록 표도 기록순이고 시도 열이 정렬 중, 유사도 머리줄을 누르면 유사도순", async () => {
    localStorage.setItem(SORT_KEY, "recent");
    const user = await renderExcelHome();
    expect(tableWords()).toEqual(RECENT_ORDER);
    expect(sortButton("시도")).toHaveAttribute("aria-pressed", "true");
    expect(sortButton("유사도")).toHaveAttribute("aria-pressed", "false");

    await user.click(sortButton("유사도"));
    expect(tableWords()).toEqual(RANK_ORDER);
    expect(sortButton("유사도")).toHaveAttribute("aria-pressed", "true");
    expect(sortButton("시도")).toHaveAttribute("aria-pressed", "false");
  });

  it("시도 머리줄을 누르면 기록순, 선택된 셀은 방금 입력한 단어 줄에 그대로", async () => {
    const user = await renderExcelHome();
    expect(tableWords()).toEqual(RANK_ORDER);
    expect(cellAddress()).toBe(`B${rowNumberOf("단어3")}`);

    await user.click(sortButton("시도"));
    expect(tableWords()).toEqual(RECENT_ORDER);
    expect(cellAddress()).toBe(`B${rowNumberOf("단어3")}`);
    expect(localStorage.getItem(SORT_KEY)).toBe("recent");
  });

  it("리본 Sort & Filter에서 기록순을 고르면 기록순이고 메뉴가 닫힌다. 다시 열면 지금 정렬이 표시된다", async () => {
    const user = await renderExcelHome();
    await user.click(sortMenuButton());
    const menu = within(sortMenu()!);
    expect(menu.getAllByRole("menuitemradio").map((i) => i.getAttribute("aria-checked"))).toEqual(["true", "false"]);

    await user.click(menu.getAllByRole("menuitemradio")[1]);
    expect(sortMenu()).not.toBeInTheDocument();
    expect(tableWords()).toEqual(RECENT_ORDER);

    await user.click(sortMenuButton());
    expect(within(sortMenu()!).getAllByRole("menuitemradio").map((i) => i.getAttribute("aria-checked"))).toEqual([
      "false",
      "true",
    ]);
  });

  it("리본 정렬 메뉴를 열고 Esc 또는 바깥을 누르면 메뉴가 닫히고 정렬은 그대로", async () => {
    const user = await renderExcelHome();
    await user.click(sortMenuButton());
    expect(sortMenu()).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(sortMenu()).not.toBeInTheDocument();

    await user.click(sortMenuButton());
    expect(sortMenu()).toBeInTheDocument();
    await user.click(document.body);
    expect(sortMenu()).not.toBeInTheDocument();
    expect(tableWords()).toEqual(RANK_ORDER);
  });
});
