// 로직: 다크 여부 규칙 (docs/specs/dark-mode Dec-2, Dec-11)
import { describe, expect, it } from "vitest";
import { isDarkPage } from "./darkMode";

describe("다크 여부", () => {
  it.each(["/", "/rule", "/stats"])("다크 설정 저장값이 없으면 → %s에서 라이트", (path) => {
    expect(isDarkPage(null, null, path)).toBe(false);
  });

  it("다크 설정 저장값이 알 수 없는 값이면 → 라이트", () => {
    expect(isDarkPage("true", "classic", "/")).toBe(false);
  });

  it.each([["classic"], [null]])("다크로 저장돼 있고 UI 테마가 %s이면 → 메인에서 다크", (theme) => {
    expect(isDarkPage("dark", theme, "/")).toBe(true);
  });

  it("다크로 저장돼 있고 UI 테마가 excel이면 → 메인에서 라이트", () => {
    expect(isDarkPage("dark", "excel", "/")).toBe(false);
  });

  it.each(["/rule", "/stats", "/notices", "/terms", "/login"])(
    "다크로 저장돼 있고 UI 테마가 excel이면 → 메인이 아닌 %s에서 다크",
    (path) => {
      expect(isDarkPage("dark", "excel", path)).toBe(true);
    }
  );
});
