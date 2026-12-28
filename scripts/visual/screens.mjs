// 찍을 화면 목록. 화면마다 라이트·다크 두 장을 찍는다.
// 새 화면을 넣으려면 여기에 한 항목을 추가한다 (README.md "화면 추가")
import { SCENARIOS } from "../../src/app/dev/fixtures.ts";
import { FAIL_WORD } from "./fakeServer.mjs";

const GAME_KEY = "newmantle_game_data";

/** 다시 온 사용자: 첫 방문 안내·말풍선을 모두 본 상태, 최신 공지 읽음 */
export const RETURNING = {
  newmantle_rule_modal_seen: "1",
  newmantle_input_tooltip_done: "1",
  "newmantle-settings-tooltip-done": "1",
  "newmantle-excel-settings-tooltip-done": "1",
  "stats-tooltip-dismissed": "1",
  "login-tooltip-dismissed": "1",
  newmantle_last_seen_notification_id: "999999",
  newmantle_guest_id: "00000000-0000-4000-8000-00000000abcd",
};

/** 개발 페이지(src/app/dev/DevPanel.tsx)의 seed와 같은 방식으로 오늘 기록을 만든다 */
function gameData(scenario, today, now) {
  const s = SCENARIOS.find((x) => x.id === scenario);
  if (!s) throw new Error(`fixtures.ts에 없는 시나리오: ${scenario}`);
  const attempts = s.words.filter((x) => x.attempt > 0 && !(s.givenUp && x.correct)).length;
  return JSON.stringify({
    submittedWords: s.words,
    attempts,
    solvedAttempts: s.solved || s.givenUp ? attempts : null,
    gameCompleted: !!(s.solved || s.givenUp),
    lastPlayedDate: today,
    hintUsed: s.words.filter((x) => x.attempt === -1 && x.rank > 0).length,
    givenUp: !!s.givenUp,
    initialConsonantHintUsed: s.words.some((x) => x.attempt === -1 && x.rank === 0),
    firstActionAt: now - 8 * 60_000,
    endedAt: s.solved || s.givenUp ? now : null,
  });
}

const clickButton = (name) => async (page) => {
  await page.getByRole("button", { name }).first().click();
};
const waitDialog = async (page) => {
  await page.getByRole("dialog").first().waitFor({ timeout: 3000 });
};

/**
 * id: 파일 이름·--only 필터에 쓰는 이름
 * title: 리포트에 보이는 이름
 * path: 열 주소 (기본 "/")
 * storage(ctx): localStorage 값. ctx = { today, now }
 * login: "named"(닉네임 있음) | "unnamed"(닉네임 없음) | 없음(게스트)
 * action(page): 열고 나서 할 조작 (창 열기 등)
 */
const classicScenarios = SCENARIOS.map((s) => ({
  id: `main-${s.id}`,
  title: `메인 · ${s.label}`,
  storage: ({ today, now }) => ({ ...RETURNING, [GAME_KEY]: gameData(s.id, today, now) }),
}));

export const SCREENS = [
  // --- classic 메인 ---
  { id: "main-empty", title: "메인 · 기록 없음", storage: () => RETURNING },
  { id: "main-first-visit", title: "메인 · 첫 방문 (규칙 안내 창)", storage: () => ({}), action: waitDialog },
  {
    id: "main-tooltips",
    title: "메인 · 안내 말풍선 (규칙 창만 본 상태)",
    storage: () => ({ newmantle_rule_modal_seen: "1" }),
  },
  ...classicScenarios,
  {
    id: "main-notice-unread",
    title: "메인 · 새 공지 띠",
    storage: () => ({ ...RETURNING, newmantle_last_seen_notification_id: "0" }),
  },
  {
    id: "main-result",
    title: "결과창 (정답)",
    storage: ({ today, now }) => ({ ...RETURNING, [GAME_KEY]: gameData("solved", today, now) }),
    action: async (page) => {
      await clickButton(/결과창 보기/)(page);
      await waitDialog(page);
    },
  },
  {
    id: "main-result-gave-up",
    title: "결과창 (포기)",
    storage: ({ today, now }) => ({ ...RETURNING, [GAME_KEY]: gameData("gave-up", today, now) }),
    action: async (page) => {
      await clickButton(/결과창 보기/)(page);
      await waitDialog(page);
    },
  },
  { id: "main-hint", title: "힌트 창", storage: () => RETURNING, action: clickButton("힌트") },
  {
    id: "main-give-up",
    title: "포기 창",
    storage: () => RETURNING,
    action: async (page) => {
      await clickButton("포기")(page);
      await waitDialog(page);
    },
  },
  { id: "main-settings", title: "설정 패널 (게스트)", storage: () => RETURNING, action: clickButton("설정") },
  {
    id: "main-feedback",
    title: "피드백 창",
    storage: () => RETURNING,
    action: async (page) => {
      await clickButton("설정")(page);
      await page.getByText("피드백 남기기").click();
      await waitDialog(page);
    },
  },
  {
    id: "main-feedback-sent",
    title: "피드백 창 (보낸 뒤)",
    storage: ({ today }) => ({ ...RETURNING, newmantle_feedback_sent_date: today }),
    action: async (page) => {
      await clickButton("설정")(page);
      await page.getByText("피드백 남기기").click();
      await waitDialog(page);
    },
  },
  {
    id: "main-toast",
    title: "제출 실패 토스트 (2번 연속)",
    storage: () => RETURNING,
    action: async (page) => {
      const input = page.getByRole("textbox").first();
      for (let i = 0; i < 2; i++) {
        await input.fill(FAIL_WORD);
        await input.press("Enter");
        await page.waitForTimeout(400);
      }
    },
  },
  { id: "main-login", title: "메인 · 로그인", storage: () => RETURNING, login: "named" },
  {
    id: "main-login-menu",
    title: "닉네임 메뉴 (로그인)",
    storage: () => RETURNING,
    login: "named",
    action: clickButton(/메뉴$/),
  },
  { id: "main-nickname-setup", title: "닉네임 설정 창", storage: () => RETURNING, login: "unnamed", action: waitDialog },

  // --- 하위 페이지 ---
  { id: "rule", title: "규칙", path: "/rule", storage: () => RETURNING },
  { id: "notices", title: "공지", path: "/notices", storage: () => RETURNING },
  { id: "terms", title: "약관", path: "/terms", storage: () => RETURNING },
  { id: "login", title: "로그인 페이지", path: "/login", storage: () => RETURNING },
  { id: "stats", title: "통계 (로그인)", path: "/stats", storage: () => RETURNING, login: "named" },
  { id: "stats-guest", title: "통계 (게스트)", path: "/stats", storage: () => RETURNING },

  // --- excel (메인은 다크 설정과 상관없이 라이트여야 함) ---
  {
    id: "excel-empty",
    title: "excel 메인 · 기록 없음",
    storage: () => ({ ...RETURNING, "newmantle-ui-theme": "excel" }),
  },
  {
    id: "excel-spread",
    title: "excel 메인 · 순위 골고루",
    storage: ({ today, now }) => ({ ...RETURNING, "newmantle-ui-theme": "excel", [GAME_KEY]: gameData("spread", today, now) }),
  },
  ...["solved", "gave-up"].map((id) => ({
    id: `excel-${id}`,
    title: `excel 메인 · ${id === "solved" ? "맞힘" : "포기"}`,
    storage: ({ today, now }) => ({ ...RETURNING, "newmantle-ui-theme": "excel", [GAME_KEY]: gameData(id, today, now) }),
  })),
  {
    id: "excel-recent",
    title: "excel 메인 · 기록순 정렬",
    storage: ({ today, now }) => ({
      ...RETURNING,
      "newmantle-ui-theme": "excel",
      "newmantle-history-sort": "recent",
      [GAME_KEY]: gameData("spread", today, now),
    }),
  },
];

export const THEMES = ["light", "dark"];
