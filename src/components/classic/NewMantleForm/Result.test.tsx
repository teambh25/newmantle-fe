// 화면 레벨: 결과창에 무엇이 보이는지, 통계가 늦거나 없을 때, 결과창에서 로그인하고 돌아왔을 때
// 제목을 고르는 규칙은 src/utils/gameResult.test.ts, 조회 규칙은 src/hooks/useDailyResult.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import { ANSWER, gameServer } from "@/test/fakeGameServer";
import { findResultDialog, giveUpViaDialog, input, setup, submitWord } from "@/test/formHarness";

type Auth = { user: null | { id: string }; nickname: string | null };
const auth = vi.hoisted(() => ({ user: null, nickname: "tester" }) as Auth);
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: auth.user && { access_token: "test-token", user: auth.user } } }),
      getUser: async () => ({ data: { user: auth.user } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () =>
            auth.nickname ? { data: { nickname: auth.nickname }, error: null } : { data: null, error: { code: "PGRST116" } },
        }),
      }),
    }),
  }),
}));

beforeEach(() => {
  auth.user = null;
  auth.nickname = "tester";
});

async function solve() {
  const view = await setup();
  await submitWord(view.user, "가까운말", 150);
  await view.user.type(input(), `${ANSWER.word}{Enter}`);
  return { ...view, result: await findResultDialog() };
}

const chart = (result: HTMLElement) => within(result).queryByRole("img", { name: /시도 횟수 분포/ });
const loginLink = (result: HTMLElement) => within(result).queryByRole("link", { name: /로그인/ });
const shareButtons = (result: HTMLElement) => within(result).getAllByRole("button", { name: /공유/ });

describe("무엇이 보이는지", () => {
  it("게스트가 맞힘 → 시도·힌트·걸린 시간, 정답과 정답률, 상위 %가 있는 그래프, 로그인 링크, 공유 버튼 둘, 피드백 버튼", async () => {
    gameServer.setStreak(3);
    const { result } = await solve();
    await waitFor(() => expect(chart(result)).toBeInTheDocument());
    expect(gameServer.count("daily")).toBe(1);
    expect(result).toHaveTextContent(/2번.*힌트.*1분 미만/);
    expect(result).toHaveTextContent(/3일/);
    expect(within(result).getByText(ANSWER.word)).toBeInTheDocument();
    expect(result).toHaveTextContent(/81%/);
    expect(result).toHaveTextContent(/29%/);
    expect(loginLink(result)).toHaveAttribute("href", "/login");
    expect(shareButtons(result)).toHaveLength(2);
    expect(within(result).getByRole("button", { name: /피드백/ })).toBeInTheDocument();
  });

  it("회원이 맞힘 → 로그인 링크가 없다", async () => {
    auth.user = { id: "user-1" };
    const { result } = await solve();
    await waitFor(() => expect(chart(result)).toBeInTheDocument());
    expect(loginLink(result)).not.toBeInTheDocument();
  });

  it("맞힘, 상위 %와 정답률이 아직 없음 → 그래프에 내 위치만 있고, 정답률 자리에 집계 중임이 보인다", async () => {
    gameServer.setDaily({ top_percent: null, success_rate: null });
    const { result } = await solve();
    await waitFor(() => expect(chart(result)).toHaveAccessibleName(/내 위치/));
    expect(result).not.toHaveTextContent(/%/);
    expect(result).toHaveTextContent(/집계/);
  });

  it("포기 → 정답과 정답률은 있고 그래프와 로그인 링크는 없다", async () => {
    gameServer.setDaily({ top_percent: null, distribution: null });
    const { user } = await setup();
    await submitWord(user, "가까운말", 150);
    await giveUpViaDialog(user, { keepResultOpen: true });
    const result = await findResultDialog();
    await waitFor(() => expect(result).toHaveTextContent(/81%/));
    expect(within(result).getByText(ANSWER.word)).toBeInTheDocument();
    expect(chart(result)).not.toBeInTheDocument();
    expect(loginLink(result)).not.toBeInTheDocument();
  });
});

describe("통계가 늦거나 없을 때", () => {
  it("통계 응답이 늦음 → 먼저 열리고, 응답이 오면 순번과 그래프가 나타난다", async () => {
    gameServer.setDaily({ solve_order: 57 });
    const held = gameServer.holdNext("daily");
    const { result } = await solve();
    expect(result).not.toHaveTextContent(/57번째/);
    expect(chart(result)).not.toBeInTheDocument();

    await held.release();
    await waitFor(() => expect(result).toHaveTextContent(/57번째/));
    expect(chart(result)).toBeInTheDocument();
  });

  it("통계 조회 실패 → 통계 자리만 빠지고 공유 버튼을 쓸 수 있다", async () => {
    gameServer.failNext("daily");
    const { result } = await solve();
    expect(chart(result)).not.toBeInTheDocument();
    expect(result).not.toHaveTextContent(/%|집계/);
    shareButtons(result).forEach((b) => expect(b).toBeEnabled());
  });
});

describe("결과창에서 로그인", () => {
  const resultDialog = () => screen.queryByRole("dialog", { name: "게임 결과" });
  /** 로그인 페이지로 나감: jsdom은 이동하지 않으므로 화면을 내린다 */
  async function leaveForLogin() {
    const view = await solve();
    await view.user.click(loginLink(view.result)!);
    view.unmount();
    const { clearAuthCache } = await import("@/hooks/useAuthUser");
    clearAuthCache();
  }

  it("로그인하고 돌아옴 → 결과창이 다시 열리고 회원의 통계를 받는다. 새로고침하면 다시 열리지 않는다", async () => {
    await leaveForLogin();
    auth.user = { id: "user-1" };
    const back = await setup();
    await waitFor(() => expect(chart(resultDialog()!)).toBeInTheDocument());
    expect(gameServer.requests.filter((r) => r.kind === "daily").at(-1)?.auth).toEqual({ token: "test-token" });
    back.unmount();

    await setup();
    await new Promise((r) => setTimeout(r, 50));
    expect(resultDialog()).not.toBeInTheDocument();
  });

  it("로그인하지 않고 돌아옴 → 다시 열리지 않는다", async () => {
    await leaveForLogin();
    await setup();
    await new Promise((r) => setTimeout(r, 50));
    expect(resultDialog()).not.toBeInTheDocument();
  });

  it("처음 로그인한 회원(닉네임 설정 창이 뜸) → 닉네임을 정한 뒤에 다시 열린다", async () => {
    await leaveForLogin();
    auth.user = { id: "user-1" };
    auth.nickname = null;
    await setup();
    await new Promise((r) => setTimeout(r, 50));
    expect(resultDialog()).not.toBeInTheDocument();

    const { notifyNicknameSaved } = await import("@/hooks/useAuthUser");
    notifyNicknameSaved("새닉네임");
    expect(await findResultDialog()).toBeInTheDocument();
  });
});
