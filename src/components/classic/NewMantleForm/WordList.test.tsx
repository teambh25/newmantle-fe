// 화면 레벨: 입력 단어 목록. 무엇을 어디에 둘지는 로직(src/utils/board.test.ts)
import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { formatGameDate, getKSTDateString } from "@/utils/date";
import { ClassicGameScreen } from "@/test/formHarness";
import { amplitudeEvents, userProperties } from "@/test/gameHarness";
import type { SubmittedWord } from "@/utils/api";

function word(i: number, extra: Partial<SubmittedWord> = {}): SubmittedWord {
  return { word: `단어${i}`, similarity: 10, rank: 100 + i, attempt: i, correct: false, ...extra };
}

/** 저장된 기록으로 시작 (최근 것이 앞) */
function storeWords(words: SubmittedWord[], extra: Record<string, unknown> = {}) {
  localStorage.setItem(
    "newmantle_game_data",
    JSON.stringify({
      submittedWords: words,
      attempts: words.filter((w) => w.attempt > 0).length,
      lastPlayedDate: getKSTDateString(),
      ...extra,
    }),
  );
}

const escapeRegExp = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const CONSONANT = "ㅅㄹ";
const consonant = (): SubmittedWord => ({ word: CONSONANT, similarity: null, rank: 0, attempt: -1, correct: false });

const nWords = (n: number) => Array.from({ length: n }, (_, k) => word(n - k));

async function renderForm() {
  render(<ClassicGameScreen />);
  await waitFor(() => expect(screen.getByRole("textbox")).toBeEnabled());
}

/** 방금 입력 칸 = 진행 상황 카드 (docs/archive/ui/progress-card/plan.md 4) */
const latestCard = () => screen.queryByRole("region", { name: "방금 입력" });
const historyTable = () => screen.queryByRole("table", { name: "기록" });
/** 표 안 머리줄을 뺀 줄 */
const rowsOf = (t: HTMLElement | null) =>
  t ? within(t).queryAllByRole("row").filter((r) => within(r).queryAllByRole("columnheader").length === 0) : [];
/** 카드의 방금 항목(말풍선). 아무것도 안 했으면 빈 배열 */
function latestItems(): HTMLElement[] {
  const card = latestCard();
  const bubble = card && within(card).queryByRole("status");
  return bubble ? [bubble] : [];
}
/** 보이는 단어 줄: 방금 항목 + 기록 표 */
function wordRows() {
  return [...latestItems(), ...rowsOf(historyTable())];
}
const button = (name: "접기" | "더보기") => screen.queryByRole("button", { name });

/** 기록 표 줄 (방금 단어도 들어 있음, word-list/plan.md 1) */
const tableRows = () => rowsOf(historyTable());

describe("보이는 개수", () => {
  it("8개면 표 8줄 전부 + 접기", async () => {
    storeWords(nWords(8));
    await renderForm();
    expect(tableRows()).toHaveLength(8);
    expect(button("접기")).toBeInTheDocument();
  });

  it("7개면 표 7줄, 접기·더보기 없음", async () => {
    storeWords(nWords(7));
    await renderForm();
    expect(tableRows()).toHaveLength(7);
    expect(button("접기")).not.toBeInTheDocument();
    expect(button("더보기")).not.toBeInTheDocument();
  });

  it("접기를 누르면 7줄 + 더보기", async () => {
    storeWords(nWords(8));
    await renderForm();
    await userEvent.setup({ pointerEventsCheck: 0 }).click(screen.getByRole("button", { name: "접기" }));
    expect(tableRows()).toHaveLength(7);
    expect(button("더보기")).toBeInTheDocument();
  });

  it("접기를 누르고 새로고침 → 7줄 + 더보기", async () => {
    storeWords(nWords(8));
    const { unmount } = render(<ClassicGameScreen />);
    await waitFor(() => expect(screen.getByRole("textbox")).toBeEnabled());
    await userEvent.setup({ pointerEventsCheck: 0 }).click(screen.getByRole("button", { name: "접기" }));
    unmount();

    await renderForm();
    expect(tableRows()).toHaveLength(7);
    expect(button("더보기")).toBeInTheDocument();
  });
});

describe("기록 표 접힘 사용자 속성", () => {
  it("화면을 열면 펼침, 직접 바꾼 적 없음을 보낸다", async () => {
    storeWords(nWords(8));
    await renderForm();
    expect(userProperties()).toContainEqual({ classic_history_table: "expanded", classic_history_table_chosen: false });
  });

  it("접기를 누르면 접힘, 직접 바꾼 적 있음을 보낸다", async () => {
    storeWords(nWords(8));
    await renderForm();
    await userEvent.setup({ pointerEventsCheck: 0 }).click(screen.getByRole("button", { name: "접기" }));
    expect(userProperties().at(-1)).toEqual({ classic_history_table: "collapsed", classic_history_table_chosen: true });
  });
});

// 배포 후 일주일만 보내는 이벤트. 이벤트 코드를 지울 때 이 describe도 지운다
describe("기록 표 토글 이벤트", () => {
  it("낸 단어 8개 + 힌트 단어 1개에서 접기 → 접힘·입력 수 8·표 줄 수 9 이벤트, 다시 더보기 → 펼침 이벤트 하나 더", async () => {
    storeWords([word(8), { word: "힌트단어", similarity: 40, rank: 50, attempt: -1, correct: false }, ...nWords(7)]);
    await renderForm();
    const user = userEvent.setup({ pointerEventsCheck: 0 });

    await user.click(screen.getByRole("button", { name: "접기" }));
    expect(amplitudeEvents("History Table Toggled")).toEqual([
      { quiz_date: getKSTDateString(), state: "collapsed", attempts: 8, history_rows: 9 },
    ]);

    await user.click(screen.getByRole("button", { name: "더보기" }));
    expect(amplitudeEvents("History Table Toggled").map((e) => e.state)).toEqual(["collapsed", "expanded"]);
  });
});

describe("날짜 제목 (초성·정답)", () => {
  /** 날짜가 들어간 제목. 글자는 타일마다 나뉠 수 있어 텍스트를 이어 붙여 본다 */
  const dateHeading = () => screen.findByRole("heading", { name: new RegExp(escapeRegExp(formatGameDate(getKSTDateString()))) });
  const headingText = async () => ((await dateHeading()).textContent ?? "").replace(/\s/g, "");

  it("진행 중이면 초성이 제목 안에 있음", async () => {
    storeWords([word(2), consonant(), word(1)], { initialConsonantHintUsed: true });
    await renderForm();
    expect(await headingText()).toContain(CONSONANT);
  });
});

describe("힌트 단어 표시", () => {
  it("힌트 단어 줄에만 힌트 표시가 있음", async () => {
    storeWords([
      word(2),
      { word: "힌트단어", similarity: 30, rank: 40, attempt: -1, correct: false },
      word(1),
    ]);
    await renderForm();
    const rowOf = (w: string) => wordRows().find((r) => within(r).queryByText(w))!;
    expect(within(rowOf("힌트단어")).getByRole("img", { name: /힌트/ })).toBeInTheDocument();
    expect(within(rowOf("단어1")).queryByRole("img", { name: /힌트/ })).not.toBeInTheDocument();
    expect(within(rowOf("단어2")).queryByRole("img", { name: /힌트/ })).not.toBeInTheDocument();
  });
});

describe("기록 표 정렬", () => {
  // 낸 순서(1→2→3)와 순위순(2→3→1)이 다르다
  const threeWords = () => [word(3, { rank: 200 }), word(2, { rank: 100 }), word(1, { rank: 300 })];
  const tableWords = () => tableRows().map((r) => within(r).getAllByRole("cell")[1].textContent);
  const header = (name: "시도" | "순위" | "유사도") => screen.getByRole("columnheader", { name });
  const sortButton = (name: "시도" | "순위" | "유사도") => within(header(name)).getByRole("button");

  it("시도 머리줄을 누르면 기록순이고 시도 열이 정렬 중으로 알려진다. 새로고침해도 기록순", async () => {
    storeWords(threeWords());
    const { unmount } = render(<ClassicGameScreen />);
    await waitFor(() => expect(screen.getByRole("textbox")).toBeEnabled());
    expect(tableWords()).toEqual(["단어2", "단어3", "단어1"]);

    await userEvent.setup({ pointerEventsCheck: 0 }).click(sortButton("시도"));
    expect(tableWords()).toEqual(["단어3", "단어2", "단어1"]);
    expect(header("시도")).toHaveAttribute("aria-sort");
    expect(header("유사도")).not.toHaveAttribute("aria-sort");
    unmount();

    await renderForm();
    expect(tableWords()).toEqual(["단어3", "단어2", "단어1"]);
  });

  it("기록순에서 순위 머리줄을 누르면 유사도순이고 유사도 열이 정렬 중으로 알려진다", async () => {
    storeWords(threeWords());
    localStorage.setItem("newmantle-history-sort", "recent");
    await renderForm();
    await userEvent.setup({ pointerEventsCheck: 0 }).click(sortButton("순위"));
    expect(tableWords()).toEqual(["단어2", "단어3", "단어1"]);
    expect(header("유사도")).toHaveAttribute("aria-sort");
    expect(header("순위")).not.toHaveAttribute("aria-sort");
    expect(header("시도")).not.toHaveAttribute("aria-sort");
  });

  it("기록순에서 유사도 머리줄을 누르면 유사도순", async () => {
    storeWords(threeWords());
    localStorage.setItem("newmantle-history-sort", "recent");
    await renderForm();
    await userEvent.setup({ pointerEventsCheck: 0 }).click(sortButton("유사도"));
    expect(tableWords()).toEqual(["단어2", "단어3", "단어1"]);
  });

  it("기록순에서 시도 머리줄을 다시 누르면 그대로 기록순이고 사용자 속성을 다시 보내지 않는다", async () => {
    storeWords(threeWords());
    localStorage.setItem("newmantle-history-sort", "recent");
    await renderForm();
    const sent = userProperties().length;
    await userEvent.setup({ pointerEventsCheck: 0 }).click(sortButton("시도"));
    expect(tableWords()).toEqual(["단어3", "단어2", "단어1"]);
    expect(userProperties()).toHaveLength(sent);
  });

  it("정렬을 바꾸면 고른 정렬, 직접 바꾼 적 있음을 사용자 속성으로 보낸다", async () => {
    storeWords(threeWords());
    await renderForm();
    expect(userProperties()).toContainEqual({ history_sort: "rank", history_sort_chosen: false });
    await userEvent.setup({ pointerEventsCheck: 0 }).click(sortButton("시도"));
    expect(userProperties().at(-1)).toEqual({ history_sort: "recent", history_sort_chosen: true });
  });
});
