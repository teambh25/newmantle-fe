// 화면 레벨: classic 설정 패널 보기 방식 줄로 방금 입력 자리를 진행 상황 카드 / 상단바로 전환
// 문구는 검증하지 않는다. 요소는 역할과 접근 가능한 이름으로 찾는다.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";
import RulePage from "./rule/page";
import { gameServer } from "@/test/fakeGameServer";
import { PROGRESS_VIEW_TOOLTIP_DONE_KEY } from "@/utils/progressViewTooltip";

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

const STORAGE_KEY = "newmantle-progress-view";

type User = ReturnType<typeof userEvent.setup>;

const gameInput = () => screen.getByRole("textbox");
const latestCard = () => screen.queryByRole("region", { name: "방금 입력" });
const topBar = () => screen.queryByRole("table", { name: "방금 입력" });
const viewGroup = () => screen.queryByRole("radiogroup", { name: "보기 방식" });
const themeGroup = () => screen.queryByRole("radiogroup", { name: "테마" });

beforeEach(() => {
  // 첫 방문 모달·설정 안내 말풍선은 끝난 상태
  localStorage.setItem("newmantle_rule_modal_seen", "1");
  localStorage.setItem(PROGRESS_VIEW_TOOLTIP_DONE_KEY.classic, "1");
});

async function renderHome() {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<Home />);
  await waitFor(() => expect(gameInput()).toBeEnabled());
  await waitFor(() => expect(latestCard() ?? topBar()).toBeInTheDocument());
  return user;
}

async function openSettings(user: User) {
  await user.click(screen.getByRole("button", { name: "설정" }));
  return within(viewGroup()!);
}

async function chooseView(user: User, name: string) {
  const group = await openSettings(user);
  await user.click(group.getByRole("radio", { name }));
}

describe("classic 설정 패널 보기 방식", () => {
  it("처음 들어오면(단어 없음) 카드, 보기 방식은 게이지 → 표를 고르면 패널이 닫히고 상단바, 게이지를 고르면 카드로 돌아오고 매번 저장됨", async () => {
    const user = await renderHome();
    expect(latestCard()).toBeInTheDocument();
    expect(topBar()).not.toBeInTheDocument();
    const group = await openSettings(user);
    expect(group.getByRole("radio", { name: "게이지" })).toBeChecked();

    await user.click(group.getByRole("radio", { name: "표" }));

    expect(viewGroup()).not.toBeInTheDocument();
    expect(topBar()).toBeInTheDocument();
    expect(latestCard()).not.toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("bar");

    await chooseView(user, "게이지");

    expect(latestCard()).toBeInTheDocument();
    expect(topBar()).not.toBeInTheDocument();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("card");
  });

  it("저장값이 상단바 → 처음부터 상단바, 카드 없음, 보기 방식은 표", async () => {
    localStorage.setItem(STORAGE_KEY, "bar");
    const user = await renderHome();
    expect(topBar()).toBeInTheDocument();
    expect(latestCard()).not.toBeInTheDocument();

    const group = await openSettings(user);
    expect(group.getByRole("radio", { name: "표" })).toBeChecked();
  });

  it("상단바, 단어 1개 뒤 힌트 요청 실패 → 상단바 방금 입력 줄에 실패 알림", async () => {
    localStorage.setItem(STORAGE_KEY, "bar");
    const user = await renderHome();
    gameServer.setRank("사과", 500);
    await user.type(gameInput(), "사과{Enter}");
    await waitFor(() => expect(gameServer.count("guess")).toBe(1));
    await waitFor(() => expect(gameInput()).toBeEnabled());
    gameServer.failNext("hint");

    await user.click(screen.getByRole("button", { name: "힌트" }));

    await waitFor(() => expect(within(topBar()!).getByRole("alert")).toBeInTheDocument());
  });

  it("하위 페이지에서 설정을 열면 테마·보기 방식·공유 링크 줄이 없음 (공지사항·피드백은 있음)", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(<RulePage />);
    await user.click(await screen.findByRole("button", { name: "설정" }));

    expect(screen.getByRole("link", { name: "공지사항" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "피드백 남기기" })).toBeInTheDocument();
    expect(themeGroup()).not.toBeInTheDocument();
    expect(viewGroup()).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "공유 링크" })).not.toBeInTheDocument();
  });
});
