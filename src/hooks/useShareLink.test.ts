// 로직: 공유 실패를 Sentry로 보고
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import * as Sentry from "@sentry/nextjs";
import { useShareLink } from "./useShareLink";

const SOLVED_GAME = {
  submittedWords: [{ word: "정답", similarity: 100, rank: 0, attempt: 1, correct: true }],
  solvedAttempts: 1,
  gameCompleted: true,
  givenUp: false,
  hintUsed: 0,
  initialConsonantHintUsed: false,
  shareFlow: [],
};

const sentryReports = () => vi.mocked(Sentry.captureException).mock.calls;

function failClipboard(error: Error) {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: vi.fn().mockRejectedValue(error) },
    configurable: true,
  });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("공유 실패 보고", () => {
  it("네이티브 공유가 없고 결과 복사가 실패 → 공유 → Sentry에 공유 태그로 한 번 보고되고, 보고된 오류는 공유 실패 이름이 붙어 있으며 원래 오류를 담고 있다", async () => {
    const original = new DOMException("Write permission denied", "NotAllowedError");
    failClipboard(original);
    const { result } = renderHook(() => useShareLink({ gameDate: "2026-11-28", game: SOLVED_GAME }));

    await act(() => result.current.share());

    await waitFor(() => expect(sentryReports()).toHaveLength(1));
    expect(sentryReports()[0][0]).toMatchObject({ name: "ShareError", cause: original });
    expect(sentryReports()[0][1]).toMatchObject({ tags: { feature: "share" } });
  });
});
