// 게임 서버(v2 API)를 흉내 내는 가짜 fetch.
// 응답 형태는 docs/api/game-v2.md 기준. 앱 내부 함수가 아니라 HTTP 경계에서 가로채므로
// API 클라이언트 구현이 바뀌어도 테스트는 그대로 쓸 수 있다.
import type { DailyResult } from "@/types/stats";

/** stats: 개인 통계(`/v2/stats?start_date`), streak: 연속 정답 일수, daily: 결과창 통계, stats-link: 게스트 기록 합치기, sharer-stats: 예전 대결 링크의 공유자 일별 통계 */
export type RequestKind = "guess" | "hint" | "give-up" | "stats" | "streak" | "daily" | "stats-link" | "sharer-stats";

export interface RecordedRequest {
  kind: RequestKind;
  path: string;
  word?: string;
  rank?: number;
  /** 회원이면 Bearer 토큰, 게스트면 X-Guest-Id 값 */
  auth?: { token?: string; guestId?: string };
}

type GateResult = "ok" | "fail";

export interface HeldRequest {
  /** 붙잡아 둔 요청에 정상 응답한다 */
  release: () => Promise<void>;
  /** 붙잡아 둔 요청을 실패(500)로 응답한다 */
  fail: () => Promise<void>;
}

interface Gate {
  promise: Promise<GateResult>;
  resolve: (r: GateResult) => void;
  match?: (r: RecordedRequest) => boolean;
}

function createGate(): Gate {
  let resolve!: (r: GateResult) => void;
  const promise = new Promise<GateResult>((r) => (resolve = r));
  return { promise, resolve };
}

function authOf(headers: HeadersInit | undefined): RecordedRequest["auth"] {
  const h = new Headers(headers);
  const bearer = h.get("Authorization")?.replace(/^Bearer /, "");
  return { token: bearer ?? undefined, guestId: h.get("X-Guest-Id") ?? undefined };
}

const flush = () => new Promise<void>((r) => setTimeout(r, 0));

export const ANSWER = {
  word: "정답",
  tag: "감정",
  description: "테스트용 정답",
};

/** 맞힌 사람이 100명을 넘은 날, 100번째 뒤에 맞힌 사람의 통계 */
export const DAILY_RESULT: DailyResult = {
  solve_order: null,
  top_percent: 29,
  success_rate: 81,
  distribution: {
    bars: [
      { from: 1, to: 10, percent: 9 },
      { from: 11, to: 25, percent: 8 },
      { from: 26, to: 50, percent: 21 },
      { from: 51, to: 100, percent: 29 },
      { from: 101, to: 150, percent: 22 },
      { from: 151, to: 200, percent: 5 },
      { from: 201, to: 300, percent: 4 },
      { from: 301, to: null, percent: 2 },
    ],
    my_bar_index: 2,
  },
};

class FakeGameServer {
  requests: RecordedRequest[] = [];
  private guessRanks = new Map<string, number>();
  private unknownWords = new Set<string>();
  private failNextKinds: { kind: RequestKind; status: number }[] = [];
  private holdNextGates = new Map<RequestKind, Gate[]>();
  private currentStreak = 0;
  private daily: DailyResult = DAILY_RESULT;

  reset() {
    this.requests = [];
    this.guessRanks.clear();
    this.unknownWords.clear();
    this.failNextKinds = [];
    this.holdNextGates.clear();
    this.currentStreak = 0;
    this.daily = DAILY_RESULT;
  }

  /** 연속 정답 일수 조회가 돌려줄 값 */
  setStreak(days: number) {
    this.currentStreak = days;
  }

  /** 결과창 통계. 준 값만 기본값에서 바꾼다 */
  setDaily(daily: Partial<DailyResult>) {
    this.daily = { ...DAILY_RESULT, ...daily };
  }

  /** 게임 단어 목록에 없는 단어로 정한다 (guess → 404) */
  setUnknown(word: string) {
    this.unknownWords.add(word);
  }

  /** 추측 단어의 순위를 정한다. 정하지 않은 단어는 순위 밖(-1) */
  setRank(word: string, rank: number) {
    this.guessRanks.set(word, rank);
  }

  /** 다음 kind 요청 1회를 실패시킨다. 상태 코드를 주지 않으면 500 */
  failNext(kind: RequestKind, status = 500) {
    this.failNextKinds.push({ kind, status });
  }

  /** 다음 kind 요청 1회(match가 있으면 조건에 맞는 요청)를 직접 응답시키기 전까지 붙잡아 둔다 */
  holdNext(kind: RequestKind, match?: (r: RecordedRequest) => boolean): HeldRequest {
    const gate: Gate = { ...createGate(), match };
    const gates = this.holdNextGates.get(kind) ?? [];
    gates.push(gate);
    this.holdNextGates.set(kind, gates);
    return {
      release: async () => {
        gate.resolve("ok");
        await flush();
      },
      fail: async () => {
        gate.resolve("fail");
        await flush();
      },
    };
  }

  count(kind: RequestKind, filter?: (r: RecordedRequest) => boolean) {
    return this.requests.filter((r) => r.kind === kind && (!filter || filter(r))).length;
  }

  /** 일반 힌트(1~999)로 요청된 순위 목록 */
  normalHintRanks(): number[] {
    return this.requests
      .filter((r) => r.kind === "hint" && r.rank !== 0)
      .map((r) => r.rank!);
  }

  consonantHintCount() {
    return this.count("hint", (r) => r.rank === 0);
  }

  fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input.toString();
    const path = url.replace(/^.*?(\/v2\/)/, "/v2/");
    const req = { ...this.parse(path), auth: authOf(init?.headers) };
    this.requests.push(req);

    let failStatus: number | null = null;
    const failIndex = this.failNextKinds.findIndex((f) => f.kind === req.kind);
    if (failIndex !== -1) {
      failStatus = this.failNextKinds.splice(failIndex, 1)[0].status;
    }

    const gates = this.holdNextGates.get(req.kind) ?? [];
    const gateIndex = gates.findIndex((g) => !g.match || g.match(req));
    const gate = gateIndex === -1 ? undefined : gates.splice(gateIndex, 1)[0];
    if (gate) {
      if ((await gate.promise) === "fail") failStatus ??= 500;
    }

    if (failStatus !== null) return jsonResponse(failStatus, { detail: "fake server error" });
    if (req.kind === "guess" && this.unknownWords.has(req.word!)) {
      return jsonResponse(404, { detail: "Invalid guess request" });
    }
    return jsonResponse(200, this.body(req));
  };

  private parse(path: string): RecordedRequest {
    let m = path.match(/^\/v2\/quizzes\/[^/]*\/guess\/(.+)$/);
    if (m) return { kind: "guess", path, word: decodeURIComponent(m[1]) };
    m = path.match(/^\/v2\/quizzes\/[^/]*\/hint\/(-?\d+)$/);
    if (m) return { kind: "hint", path, rank: Number(m[1]) };
    if (/^\/v2\/quizzes\/[^/]*\/give-up$/.test(path)) return { kind: "give-up", path };
    if (path === "/v2/stats/link") return { kind: "stats-link", path };
    if (path === "/v2/stats/streak") return { kind: "streak", path };
    if (path.startsWith("/v2/stats/daily/")) return { kind: "daily", path };
    if (path.startsWith("/v2/stats?")) return { kind: "stats", path };
    if (path.startsWith("/v2/stats/")) return { kind: "sharer-stats", path };
    throw new Error(`fakeGameServer: 알 수 없는 요청 ${path}`);
  }

  private body(req: RecordedRequest): unknown {
    switch (req.kind) {
      case "guess": {
        if (req.word === ANSWER.word) {
          return { correct: true, rank: null, score: null, answer: ANSWER };
        }
        const rank = this.guessRanks.get(req.word!) ?? -1;
        return { correct: false, rank, score: rank === -1 ? 5 : 50, answer: null };
      }
      case "hint":
        return req.rank === 0
          ? { hint: "ㅈㄷ", score: null }
          : { hint: `힌트${req.rank}`, score: 50 };
      case "give-up":
        return ANSWER;
      case "stats":
        return {
          calendar: [],
          summary: {
            total_success_days: 0,
            total_played_days: 0,
            success_rate: 0,
            current_streak: 0,
            max_streak: 0,
            avg_guess_when_correct: 0,
            avg_hints_when_correct: 0,
          },
        };
      case "streak":
        return { current_streak: this.currentStreak };
      case "daily":
        return this.daily;
      case "stats-link":
        return null;
      case "sharer-stats":
        return { hint_count: 0 };
    }
  }
}

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

export const gameServer = new FakeGameServer();
