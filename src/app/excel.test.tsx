// 화면 레벨: excel 테마 메인 화면 (docs/specs/excel-ui)
// 문구는 검증하지 않는다. 요소는 역할과 접근 가능한 이름으로 찾는다.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "./page";
import { notifications } from "@/static/notifications";
import { ANSWER, gameServer } from "@/test/fakeGameServer";
import { asTouchDevice } from "@/test/device";
import { getLatestNotification } from "@/utils/notifications";

// 로그인 여부를 케이스마다 바꾼다 (기본: 비로그인)
const auth = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }));

// 메인 화면은 헤더 로그인 버튼·설정 메뉴(getUser, profiles 조회, signOut)와 닉네임 설정 창(getSession)이 Supabase를 쓴다
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: auth.user } }),
      signOut: async () => ({ error: null }),
      getSession: async () => ({
        data: { session: auth.user ? { access_token: "test-token", user: auth.user } : null },
      }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    // 로그인 유저는 닉네임이 있어 닉네임 설정 창이 열리지 않는다
    from: () => ({
      select: () => ({
        eq: () => ({ single: async () => ({ data: { nickname: NICKNAME } }) }),
      }),
    }),
  }),
}));

const NICKNAME = "tester";
const LAST_SEEN_KEY = "newmantle_last_seen_notification_id";
const LEGACY_CHECK_KEY = "newmantle_last_notification_check";

beforeEach(() => {
  auth.user = null;
  localStorage.setItem("newmantle-ui-theme", "excel");
});

/** excel 메인을 렌더링하고, 게임 입력창과 헤더 계정 영역이 준비될 때까지 기다린다 */
// 피드백 행을 펼치기 전에는 입력창이 게임 입력창 하나뿐
const gameInput = () => screen.getByRole("textbox");

async function renderExcelHome() {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  const view = render(<Home />);
  await waitFor(() => expect(gameInput()).toBeEnabled());
  // 로그인 확인 전에도 로그인 링크가 보이므로, 로그인한 상태면 닉네임 버튼이 나올 때까지 기다린다
  await waitFor(() =>
    expect(
      auth.user
        ? screen.getByRole("button", { name: new RegExp(NICKNAME) })
        : screen.getByRole("link", { name: "로그인" })
    ).toBeInTheDocument()
  );
  return { user, ...view };
}

describe("첫 방문 안내 모달", () => {
  it("첫 방문이어도 excel에서는 모달이 열리지 않음", async () => {
    await renderExcelHome();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("로그아웃 위치", () => {
  // 로그인하면 닉네임 버튼이 설정 메뉴를 겸한다
  it("로그인하면 닉네임 버튼 메뉴에 로그아웃이 있고 설정 버튼은 따로 없음", async () => {
    auth.user = { id: "user-1", email: "tester@example.com" };
    const { user } = await renderExcelHome();
    expect(screen.queryByRole("button", { name: "로그아웃" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "설정" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: new RegExp(NICKNAME) }));
    expect(await screen.findByRole("button", { name: "로그아웃" })).toBeInTheDocument();
  });
});

describe("새 공지 알림 / 공지 읽음", () => {
  const latestId = getLatestNotification(notifications)!.id;
  const olderId = String(Number(latestId) - 1);
  // 설정 메뉴의 공지사항 링크는 메뉴를 열어야 보이므로, 닫힌 화면의 /notices 링크는 공지 띠뿐이다 (상태 표시줄에 겹쳐 나오면 2개)
  const noticeLinks = () =>
    screen.queryAllByRole("link").filter((a) => a.getAttribute("href") === "/notices");
  const closeNotice = () => screen.queryByRole("button", { name: "공지 닫기" });

  it("안 읽은 최신 공지가 있으면 /notices로 가는 공지 띠가 한 곳에만 보이고 닫을 수 있음", async () => {
    localStorage.setItem(LAST_SEEN_KEY, olderId);
    await renderExcelHome();
    expect(noticeLinks()).toHaveLength(1);
    expect(closeNotice()).toBeInTheDocument();
  });

  it("최신 공지를 읽었으면 알림이 없음", async () => {
    localStorage.setItem(LAST_SEEN_KEY, latestId);
    await renderExcelHome();
    expect(noticeLinks()).toHaveLength(0);
    expect(closeNotice()).not.toBeInTheDocument();
  });

  it("메인에 들어오기만 해서는 읽음 저장값(새 키·기존 키)이 바뀌지 않음", async () => {
    const legacy = "2026-01-01T00:00:00.000Z";
    localStorage.setItem(LAST_SEEN_KEY, olderId);
    localStorage.setItem(LEGACY_CHECK_KEY, legacy);
    // setTimeout까지 가짜 타이머로 바꾸고 가짜 시계를 흘린다. 기존 공지 목록은 마운트 100ms 뒤 기존 키를 덮어썼다
    vi.useRealTimers();
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"],
      shouldAdvanceTime: true,
    });
    await renderExcelHome();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(localStorage.getItem(LAST_SEEN_KEY)).toBe(olderId);
    expect(localStorage.getItem(LEGACY_CHECK_KEY)).toBe(legacy);
  });
});

describe("게임 결과와 피드백 행", () => {
  it("정답 제출 → 창 없이 시트에 공유·피드백 링크가 보이고, 의견 보내기로 피드백 칸이 펼쳐지며 포커스가 가고 다시 누르면 접힘", async () => {
    const { user } = await renderExcelHome();
    await user.type(gameInput(), `${ANSWER.word}{Enter}`);

    const feedbackButton = await screen.findByRole("button", { name: /의견 보내기/ });
    expect(screen.getByRole("button", { name: /기록 보내기/ })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(feedbackButton);
    // 펼쳐진 피드백 칸에 바로 쓸 수 있게 포커스가 간다
    expect(screen.getByRole("textbox", { name: "피드백 내용" })).toHaveFocus();
    await user.click(feedbackButton);
    expect(screen.queryByRole("textbox", { name: "피드백 내용" })).not.toBeInTheDocument();
  });
});

describe("공유", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "share");
  });

  it("터치 기기, 정답 후 공유 행 → classic과 같은 공유 텍스트 하나가 공유 시트로 넘어감", async () => {
    asTouchDevice();
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    const { user } = await renderExcelHome();
    await user.type(gameInput(), `${ANSWER.word}{Enter}`);

    await user.click(await screen.findByRole("button", { name: /기록 보내기/ }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const data = share.mock.calls[0][0];
    expect(Object.keys(data)).toEqual(["text"]);
    expect(data.text).toContain("utm_content=brag");
  });
});

describe("결과·그래프 전환", () => {
  const chart = () => screen.queryByRole("img", { name: "순위 그래프" });
  const shareButton = () => screen.queryByRole("button", { name: /기록 보내기/ });

  it("진행 중에는 그래프가 보이고 전환 탭은 없음", async () => {
    await renderExcelHome();
    expect(chart()).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("정답 후 결과가 먼저 보이고, 그래프 탭으로 바꾸면 그래프만, 결과 탭으로 돌아오면 결과. 그래프로 바꾸면 피드백 칸은 접힘", async () => {
    const { user } = await renderExcelHome();
    await user.type(gameInput(), `${ANSWER.word}{Enter}`);

    expect(await screen.findByRole("tab", { name: "결과" })).toHaveAttribute("aria-selected", "true");
    expect(shareButton()).toBeInTheDocument();
    expect(chart()).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /의견 보내기/ }));
    await user.click(screen.getByRole("tab", { name: "그래프" }));
    expect(chart()).toBeInTheDocument();
    expect(shareButton()).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "피드백 내용" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "결과" }));
    expect(shareButton()).toBeInTheDocument();
    expect(chart()).not.toBeInTheDocument();
  });
});

describe("포기 확인 창", () => {
  it("취소하면 창이 닫히고 포기 요청 없음, 다시 열어 포기하기를 누르면 포기 요청", async () => {
    const { user } = await renderExcelHome();
    await user.click(screen.getByRole("button", { name: "포기" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "취소" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(gameServer.count("give-up")).toBe(0);

    await user.click(screen.getByRole("button", { name: "포기" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: /포기/ }));
    await waitFor(() => expect(gameServer.count("give-up")).toBe(1));
  });
});

describe("수식 입력줄", () => {
  it("단어를 입력하다 취소(✕)를 누르면 입력이 비워지고 요청은 없음", async () => {
    const { user } = await renderExcelHome();
    await user.type(gameInput(), "사과");
    await user.click(screen.getByRole("button", { name: "입력 취소" }));
    expect(gameInput()).toHaveValue("");
    expect(gameServer.count("guess")).toBe(0);
  });
});

describe("실패 안내", () => {
  it("힌트 요청 실패 → 화면 안에 실패 알림", async () => {
    const { user } = await renderExcelHome();
    gameServer.failNext("hint");
    await user.click(screen.getByRole("button", { name: "힌트" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});

describe("힌트·포기 뒤 입력창 커서", () => {
  it("입력창에 커서가 없는 상태 → 힌트 버튼 → 힌트를 받은 뒤 커서가 입력창에 있다", async () => {
    const { user } = await renderExcelHome();
    expect(gameInput()).not.toHaveFocus();
    await user.click(screen.getByRole("button", { name: "힌트" }));
    await waitFor(() => expect(gameServer.count("hint")).toBe(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "힌트" })).toBeEnabled());
    expect(gameInput()).toHaveFocus();
  });

  it("포기 확인 창 → 취소 → 창이 닫히고 커서가 입력창에 있다", async () => {
    const { user } = await renderExcelHome();
    await user.click(screen.getByRole("button", { name: "포기" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "취소" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(gameInput()).toHaveFocus();
  });
});

describe("Esc로 입력창에", () => {
  it("입력창 밖(페이지)에 커서 → Esc → 커서가 입력창에 있다", async () => {
    const { user } = await renderExcelHome();
    (document.activeElement as HTMLElement | null)?.blur();
    expect(gameInput()).not.toHaveFocus();
    await user.keyboard("{Escape}");
    expect(gameInput()).toHaveFocus();
  });

  it("입력창에 글자가 있음 → Esc → 입력창이 비고 커서는 입력창에 그대로", async () => {
    const { user } = await renderExcelHome();
    await user.type(gameInput(), "하늘");
    await user.keyboard("{Escape}");
    expect(gameInput()).toHaveValue("");
    expect(gameInput()).toHaveFocus();
  });
});
