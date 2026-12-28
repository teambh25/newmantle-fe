import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { gameServer } from "./fakeGameServer";
import { feedbackScript } from "./fakeFeedbackScript";
import { resetNetwork } from "./network";

// 피드백 웹앱 주소. Vitest는 .env를 읽지 않아 테스트용 값을 둔다 (가짜 웹앱이 이 접두어로 가로챈다)
process.env.NEXT_PUBLIC_FEEDBACK_URL = "https://script.google.com/macros/s/test/exec";

// ---- 외부 의존성 mock ----

// Amplitude SDK: 이벤트 기록만 남긴다
vi.mock("@amplitude/analytics-browser", () => ({
  init: vi.fn(),
  track: vi.fn(),
  identify: vi.fn(),
  setUserId: vi.fn(),
  reset: vi.fn(),
  // 사용자 속성은 identify 호출의 인자에 남는다 (userProperties() in gameHarness.ts)
  Identify: class {
    properties: Record<string, unknown> = {};
    set(name: string, value: unknown) {
      this.properties[name] = value;
      return this;
    }
  },
}));

// Sentry SDK: 직접 보고(captureException) 호출만 기록
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

// 축하 효과 라이브러리: 호출 여부만 기록
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));

// Supabase: 로그인하지 않은 게스트
vi.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: null } }),
      // 헤더 로그인 버튼(AuthButton)이 로그인 여부를 본다 (useAuthUser)
      getUser: async () => ({ data: { user: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: (table: string) => {
      throw new Error(`setup.ts Supabase mock: ${table} 테이블은 테스트 파일에서 mock한다`);
    },
  }),
}));

// ---- jsdom에 없는 브라우저 API (Radix UI용) ----

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener() {},
  removeListener() {},
  addEventListener() {},
  removeEventListener() {},
  dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.scrollIntoView ??= () => {};

// ---- 테스트마다 초기화 ----

beforeEach(() => {
  // 축하 효과는 setInterval로 3초간 그려진다. 다른 테스트로 새지 않도록 interval만 가짜로 돌린다
  // setTimeout은 user-event와 가짜 서버가 실제 것을 써야 해서 가짜로 만들지 않는다
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  gameServer.reset();
  feedbackScript.reset();
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      // 이미 중단된 요청은 브라우저처럼 바로 실패한다 (가짜 서버는 중단 신호를 따르지 않는다)
      if (init?.signal?.aborted) return Promise.reject(new DOMException("aborted", "AbortError"));
      return feedbackScript.matches(url) ? feedbackScript.fetch(url, init) : gameServer.fetch(input, init);
    })
  );
  // 요청 실패 케이스의 console.error 출력 억제
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(async () => {
  cleanup();
  // useAuthUser가 기억한 로그인 정보, 세션 확인이 멈춰 묻던 질문과 임시 게스트는 모듈 상태라 테스트 사이에 남는다.
  // 맨 위에서 불러오면 테스트 파일의 Supabase mock보다 먼저 이 파일의 mock에 묶이므로 여기서 불러온다
  (await import("@/hooks/useAuthUser")).clearAuthCache();
  (await import("@/utils/sessionCheck")).resetSessionCheck();
  vi.clearAllTimers();
  vi.useRealTimers();
  localStorage.clear();
  sessionStorage.clear();
  // 로그인 세션 쿠키 (테스트가 회원 세션이 저장된 상태를 만들 때 쓴다)
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0].trim();
    if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  });
  window.history.replaceState(null, "", "/");
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetNetwork();
});
