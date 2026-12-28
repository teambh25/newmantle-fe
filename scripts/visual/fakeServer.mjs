// 화면 비교용 가짜 서버: 게임 API + Supabase(auth·profiles) + 피드백 웹앱을 한 포트에서 흉내 낸다.
// 빌드 때 NEXT_PUBLIC_API_BASE_URL·NEXT_PUBLIC_SUPABASE_URL을 이 주소로 넣으므로 실제 서버로는 요청이 가지 않는다.
// 미들웨어(서버 쪽 supabase.auth.getUser)도 여기로 오기 때문에 로그인 화면을 찍을 수 있다.
import http from "node:http";

export const ANSWER = { word: "소리", tag: "명사", description: "물체의 진동으로 생기는 음파가 귀에 들리는 것" };

/** 이 단어를 내면 500. 토스트 화면용 */
export const FAIL_WORD = "실패";

export const USERS = {
  named: { id: "00000000-0000-4000-8000-000000000001", email: "visual@example.com", nickname: "다크확인" },
  unnamed: { id: "00000000-0000-4000-8000-000000000002", email: "newbie@example.com", nickname: null },
};

const b64url = (s) => Buffer.from(s).toString("base64url");

/** 서명은 검사하지 않으므로 형태만 맞춘 JWT. 토큰 끝에 유저 키를 넣어 누구인지 구분한다 */
export function accessToken(userKey) {
  const u = USERS[userKey];
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(
    JSON.stringify({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp: 4102444800 })
  );
  return `${header}.${payload}.${userKey}`;
}

function userJson(userKey) {
  const u = USERS[userKey];
  return {
    id: u.id,
    aud: "authenticated",
    role: "authenticated",
    email: u.email,
    app_metadata: { provider: "google", providers: ["google"] },
    user_metadata: { full_name: "Visual Check" },
    identities: [],
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

/** Supabase 세션 쿠키 값 (@supabase/ssr base64url 인코딩) */
export function sessionCookieValue(userKey) {
  const session = {
    access_token: accessToken(userKey),
    token_type: "bearer",
    expires_in: 3600,
    expires_at: 4102444800, // 2100-01-01: 새로고침(refresh) 요청이 나가지 않게
    refresh_token: `refresh-${userKey}`,
    user: userJson(userKey),
  };
  return "base64-" + b64url(JSON.stringify(session));
}

function userKeyFromAuth(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
  if (!m) return null;
  const key = m[1].split(".")[2];
  return key in USERS ? key : null;
}

/** 통계 페이지: start_date부터 어제까지 일부를 채운 달력. 끝은 서버 기준 오늘(KST)이다 (docs/api/stats.md) */
function statsOverview(startDate) {
  const statuses = ["SUCCESS_WITHOUT_HINT", "SUCCESS_WITH_HINT", "FAIL", "OUTAGE"];
  const calendar = [];
  const today = new Date(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) + "T00:00:00Z");
  const start = new Date(`${startDate}T00:00:00Z`);
  for (let i = 1; i <= 120; i++) {
    const t = new Date(today.getTime() - i * 86400000);
    if (Number.isNaN(start.getTime()) || t < start) break;
    if (i % 5 === 3) continue; // 기록 없는 날
    calendar.unshift({ date: t.toISOString().slice(0, 10), status: i % 17 === 0 ? statuses[3] : statuses[(i * 7) % 3] });
  }
  return {
    calendar,
    summary: {
      total_success_days: 31,
      total_played_days: 45,
      success_rate: 68.89,
      current_streak: 4,
      max_streak: 12,
      avg_guess_when_correct: 38.4,
      avg_hints_when_correct: 1.2,
    },
  };
}

function rankOf(word) {
  // 같은 단어면 항상 같은 순위 (화면이 실행마다 달라지지 않게)
  let h = 0;
  for (const ch of word) h = (h * 31 + ch.codePointAt(0)) % 1000;
  return h < 150 ? -1 : h;
}

function route(req, url) {
  const p = decodeURIComponent(url.pathname);
  let m;

  // --- Supabase ---
  if (p === "/auth/v1/user") {
    const key = userKeyFromAuth(req);
    return key ? [200, userJson(key)] : [401, { code: 401, msg: "no session" }];
  }
  if (p === "/auth/v1/token") {
    return [400, { error: "invalid_grant" }];
  }
  if (p === "/auth/v1/logout") return [204, null];
  if (p === "/rest/v1/profiles") {
    if (req.method !== "GET") return [201, null];
    const idEq = /^eq\.(.+)$/.exec(url.searchParams.get("id") ?? "");
    const user = idEq && Object.values(USERS).find((u) => u.id === idEq[1]);
    // .single()에서 행이 없으면 PostgREST는 406
    if (!user?.nickname) return [406, { code: "PGRST116", message: "no rows" }];
    return [200, { nickname: user.nickname }];
  }

  // --- 게임 API (docs/api/game-v2.md) ---
  if ((m = /^\/v2\/quizzes\/([^/]+)\/guess\/(.+)$/.exec(p))) {
    const word = m[2];
    if (word === FAIL_WORD) return [500, { detail: "fake failure" }];
    if (word === ANSWER.word) return [200, { correct: true, rank: null, score: null, answer: ANSWER }];
    const rank = rankOf(word);
    return [200, { correct: false, rank, score: rank === -1 ? 4.2 : Math.round((100 - rank / 12) * 100) / 100, answer: null }];
  }
  if ((m = /^\/v2\/quizzes\/([^/]+)\/hint\/(\d+)$/.exec(p))) {
    const rank = Number(m[2]);
    return [200, rank === 0 ? { hint: "ㅅㄹ", score: null } : { hint: "메아리", score: 30.5 }];
  }
  if (/^\/v2\/quizzes\/[^/]+\/give-up$/.test(p)) return [200, ANSWER];
  if (p === "/v2/stats/link") return [204, null];
  if (p === "/v2/stats") {
    if (!userKeyFromAuth(req)) return [401, { detail: "login required" }];
    return [200, statsOverview(url.searchParams.get("start_date"))];
  }
  if (p.startsWith("/v2/stats/daily/")) {
    const percents = [9, 8, 21, 29, 22, 5, 4, 2];
    const starts = [1, 11, 26, 51, 101, 151, 201, 301];
    const bars = percents.map((percent, i) => ({ from: starts[i], to: starts[i + 1] ? starts[i + 1] - 1 : null, percent }));
    return [200, { solve_order: null, top_percent: 29, success_rate: 81, distribution: { bars, my_bar_index: 2 } }];
  }
  if (p === "/v2/stats/streak") {
    return [200, { current_streak: 4 }];
  }
  if ((m = /^\/v2\/stats\/(guest|user)\/[^/]+\/([^/]+)$/.exec(p))) {
    return [200, { date: m[2], status: "SUCCESS_WITH_HINT", guess_count: 42, hint_count: 1 }];
  }

  // --- 피드백 웹앱 ---
  if (p.startsWith("/feedback")) return [200, { result: "success" }];

  return [404, { detail: `fake server: unknown ${req.method} ${p}` }];
}

export function startFakeServer(port) {
  const server = http.createServer((req, res) => {
    const cors = {
      "Access-Control-Allow-Origin": req.headers.origin ?? "*",
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] ?? "*",
      "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204, cors);
      return res.end();
    }
    req.resume();
    req.on("end", () => {
      const [status, body] = route(req, new URL(req.url, `http://127.0.0.1:${port}`));
      res.writeHead(status, { ...cors, "Content-Type": "application/json" });
      res.end(body == null ? "" : JSON.stringify(body));
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}
