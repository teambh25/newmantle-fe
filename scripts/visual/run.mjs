// 화면 before/after 비교 + 명도 대비(axe) 검사. 사용법은 scripts/visual/README.md
//
//   npm run visual                      # 마지막 커밋(HEAD) → 지금 작업 트리
//   npm run visual -- --base main       # main → 지금 작업 트리
//   npm run visual -- --only main-,stats # id에 이 글자가 들어간 화면만
//
// 두 쪽을 각각 운영 빌드로 띄우고(가짜 서버에 붙임), 같은 저장값·같은 시각으로 화면을 찍어 픽셀 비교한다.
// 리포트에는 바뀐 화면만 펼쳐 보여주고, 안 바뀐 화면은 이름만 접어 둔다.
import { spawn, execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { startFakeServer, sessionCookieValue } from "./fakeServer.mjs";
import { SCREENS, THEMES } from "./screens.mjs";
import { writeReport } from "./report.mjs";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CACHE = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache"), "newmantle-visual");
const REPORT_DIR = path.join(ROOT, ".visual");

const FAKE_PORT = 4610;
const PORTS = { before: 4611, after: 4612 };
const FAKE_URL = `http://127.0.0.1:${FAKE_PORT}`;
const VIEWPORT = { width: 390, height: 844 };
const CONCURRENCY = 4;

// 빌드에 넣는 값. .env는 복사하지 않으므로 운영 주소·키는 들어가지 않는다 (Amplitude·Sentry 키 없음 → 전송 안 함)
const BUILD_ENV = {
  NEXT_PUBLIC_API_BASE_URL: FAKE_URL,
  NEXT_PUBLIC_SUPABASE_URL: FAKE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "visual-anon-key",
  NEXT_PUBLIC_FEEDBACK_URL: `${FAKE_URL}/feedback`,
  NEXT_PUBLIC_AMPLITUDE_API_KEY: "",
  NEXT_PUBLIC_SENTRY_DSN: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
const SESSION_COOKIE = "sb-127-auth-token"; // supabase-js: sb-<호스트 첫 마디>-auth-token

// ---------------- 인자 ----------------
function parseArgs(argv) {
  const args = { base: "HEAD", head: null, only: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base") args.base = argv[++i];
    else if (a === "--head") args.head = argv[++i];
    else if (a === "--only") args.only = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "-h" || a === "--help") {
      console.log("npm run visual -- [--base <ref>] [--head <ref>] [--only <id 일부,...>]");
      process.exit(0);
    } else throw new Error(`모르는 인자: ${a}`);
  }
  return args;
}

const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }).trim();
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const ENV_KEY = sha(JSON.stringify(BUILD_ENV) + fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8")).slice(0, 12);

// ---------------- 소스 준비·빌드 ----------------
function sourceSpec(ref) {
  if (ref) {
    const tree = git("rev-parse", `${ref}^{tree}`);
    return { label: `${ref} (${git("rev-parse", "--short", ref)})`, key: `t${tree.slice(0, 16)}-${ENV_KEY}`, ref };
  }
  // 지금 작업 트리: 추적 중 + 추적 안 하지만 무시되지 않는 파일. 화면과 상관없는 문서·이 스크립트는 빼서 고쳐도 다시 빌드하지 않는다
  const irrelevant = (f) => f.startsWith("docs/") || f.startsWith("scripts/visual/") || /\.md$/.test(f) || /\.test\.tsx?$/.test(f);
  const files = git("ls-files", "-z", "-co", "--exclude-standard")
    .split("\0")
    .filter((f) => f && !irrelevant(f) && fs.existsSync(path.join(ROOT, f)) && fs.statSync(path.join(ROOT, f)).isFile())
    .sort();
  const h = crypto.createHash("sha256");
  for (const f of files) h.update(f).update("\0").update(fs.readFileSync(path.join(ROOT, f))).update("\0");
  return { label: "작업 트리", key: `w${h.digest("hex").slice(0, 16)}-${ENV_KEY}`, files };
}

function run(cmd, args, opts) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, opts);
    p.on("error", reject);
    p.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args.join(" ")} → ${code}`))));
  });
}

async function prepareBuild(spec) {
  const dir = path.join(CACHE, "builds", spec.key);
  const done = path.join(dir, ".visual-built");
  if (fs.existsSync(done)) {
    fs.utimesSync(dir, new Date(), new Date());
    console.log(`  ${spec.label}: 이전 빌드 재사용`);
    return dir;
  }
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  if (spec.ref) {
    await run("sh", ["-c", `git archive "$1" | tar -x -C "$2"`, "sh", spec.ref, dir], { cwd: ROOT, stdio: "inherit" });
  } else {
    for (const f of spec.files) {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
    }
  }
  fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(dir, "node_modules"));

  console.log(`  ${spec.label}: 빌드 중 (1~2분, 로그 ${path.join(dir, "build.log")})`);
  const log = fs.openSync(path.join(dir, "build.log"), "w");
  try {
    await run(process.execPath, [path.join(dir, "node_modules/next/dist/bin/next"), "build", "--no-lint"], {
      cwd: dir,
      env: { ...process.env, ...BUILD_ENV, NODE_ENV: "production" },
      stdio: ["ignore", log, log],
    });
  } catch (e) {
    const tail = fs.readFileSync(path.join(dir, "build.log"), "utf8").split("\n").slice(-40).join("\n");
    throw new Error(`${spec.label} 빌드 실패\n${tail}`);
  }
  // webpack 캐시는 같은 폴더에서 다시 빌드할 때만 쓰인다. 소스가 바뀌면 새 폴더에서 빌드하므로 필요 없다 (빌드당 약 500M)
  fs.rmSync(path.join(dir, ".next/cache"), { recursive: true, force: true });
  fs.writeFileSync(done, new Date().toISOString());
  return dir;
}

// 이번 실행의 before·after 두 개만 남긴다.
// 다음 실행에서 한쪽 소스가 같으면(보통 HEAD) 그쪽은 다시 빌드하지 않는다
function pruneBuilds(keep) {
  const base = path.join(CACHE, "builds");
  if (!fs.existsSync(base)) return;
  const dirs = fs
    .readdirSync(base)
    .map((d) => ({ d: path.join(base, d), t: fs.statSync(path.join(base, d)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const { d } of dirs.slice(keep)) fs.rmSync(d, { recursive: true, force: true });
}

const children = [];
async function startNext(dir, port) {
  const p = spawn(process.execPath, [path.join(dir, "node_modules/next/dist/bin/next"), "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: dir,
    env: { ...process.env, ...BUILD_ENV, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(p);
  let out = "";
  p.stdout.on("data", (d) => (out += d));
  p.stderr.on("data", (d) => (out += d));
  for (let i = 0; i < 120; i++) {
    if (p.exitCode !== null) throw new Error(`next start(${port}) 종료됨. 포트가 사용 중인지 확인\n${out}`);
    try {
      const r = await fetch(`http://127.0.0.1:${port}/rule`);
      if (r.status < 500) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`next start(${port})가 30초 안에 뜨지 않음\n${out}`);
}

// ---------------- 찍기 ----------------
const AXE_SOURCE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

function kstClock() {
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  return { today, now: Date.parse(`${today}T15:00:00+09:00`) };
}

async function stableScreenshot(page) {
  let prev = null;
  for (let i = 0; i < 8; i++) {
    const buf = await page.screenshot({ fullPage: true, animations: "disabled", caret: "hide" });
    if (prev && buf.equals(prev)) return { buf, stable: true };
    prev = buf;
    await page.waitForTimeout(300);
  }
  return { buf: prev, stable: false };
}

async function capture(browser, side, screen, theme, clock) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    reducedMotion: "reduce",
  });
  const blocked = new Set();
  try {
    await context.route("**/*", (r) => {
      const host = new URL(r.request().url()).hostname;
      if (host === "127.0.0.1" || host === "localhost") return r.continue();
      blocked.add(host);
      return r.abort();
    });
    await context.clock.setFixedTime(clock.now);
    const storage = { ...screen.storage(clock) };
    if (theme === "dark") storage["newmantle-dark-mode"] = "dark";
    await context.addInitScript((entries) => {
      if (sessionStorage.getItem("__visual_seeded")) return;
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      sessionStorage.setItem("__visual_seeded", "1");
    }, storage);
    if (screen.login) {
      await context.addCookies([
        { name: SESSION_COOKIE, value: sessionCookieValue(screen.login), domain: "127.0.0.1", path: "/" },
      ]);
    }

    const page = await context.newPage();
    page.setDefaultNavigationTimeout(30000);
    page.setDefaultTimeout(5000); // 조작 대상이 없는 쪽(예: before에 없는 버튼)에서 오래 기다리지 않게
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));
    await page.goto(`http://127.0.0.1:${PORTS[side]}${screen.path ?? "/"}`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    let actionError = null;
    if (screen.action) {
      try {
        await screen.action(page);
      } catch (e) {
        actionError = e.message.split("\n")[0];
      }
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
    }
    const shot = await stableScreenshot(page);

    await page.addScriptTag({ content: AXE_SOURCE });
    const axe = await page.evaluate(async () => {
      const r = await window.axe.run(document, {
        runOnly: { type: "rule", values: ["color-contrast"] },
        resultTypes: ["violations", "incomplete"],
      });
      const pick = (n) => {
        const d = n.any[0]?.data ?? {};
        const el = document.querySelector(n.target[0]);
        return {
          target: n.target.join(" "),
          text: (el?.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40),
          fg: d.fgColor,
          bg: d.bgColor,
          ratio: d.contrastRatio,
          expected: d.expectedContrastRatio,
          reason: n.any[0]?.message ?? "",
        };
      };
      return {
        violations: r.violations.flatMap((v) => v.nodes.map(pick)),
        incomplete: r.incomplete.flatMap((v) => v.nodes.map(pick)),
      };
    });
    const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
    return { png: shot.buf, stable: shot.stable, axe, actionError, pageErrors, blocked: [...blocked], dark };
  } finally {
    await context.close();
  }
}

// ---------------- 비교 ----------------
function compare(a, b) {
  const A = PNG.sync.read(a);
  const B = PNG.sync.read(b);
  const w = Math.max(A.width, B.width);
  const h = Math.max(A.height, B.height);
  const pad = (img) => {
    if (img.width === w && img.height === h) return img.data;
    const out = Buffer.alloc(w * h * 4); // 모자란 부분은 투명 → 차이로 잡힘
    for (let y = 0; y < img.height; y++) img.data.copy(out, y * w * 4, y * img.width * 4, (y + 1) * img.width * 4);
    return out;
  };
  const diff = new PNG({ width: w, height: h });
  const count = pixelmatch(pad(A), pad(B), diff.data, w, h, { threshold: 0.1, alpha: 0.25, diffColor: [255, 0, 90] });
  const sizeChanged = A.width !== B.width || A.height !== B.height;
  return { count, sizeChanged, changed: count > 0 || sizeChanged, diffPng: PNG.sync.write(diff), sizes: [[A.width, A.height], [B.width, B.height]] };
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    })
  );
  return out;
}

// ---------------- 실행 ----------------
async function main() {
  const args = parseArgs(process.argv.slice(2));
  const screens = args.only ? SCREENS.filter((s) => args.only.some((o) => s.id.includes(o))) : SCREENS;
  if (screens.length === 0) throw new Error(`--only에 맞는 화면이 없음. id 목록: ${SCREENS.map((s) => s.id).join(", ")}`);

  console.log("1/4 빌드 준비");
  const specs = { before: sourceSpec(args.base), after: sourceSpec(args.head) };
  if (specs.before.key === specs.after.key) {
    console.log(`  before와 after 소스가 같습니다 (${specs.before.label} = ${specs.after.label}). 비교할 변경이 없음`);
    return;
  }
  const dirs = { before: await prepareBuild(specs.before), after: await prepareBuild(specs.after) };
  pruneBuilds(2);

  console.log("2/4 서버 시작");
  const fake = await startFakeServer(FAKE_PORT);
  await Promise.all(["before", "after"].map((s) => startNext(dirs[s], PORTS[s])));

  console.log(`3/4 화면 찍기: ${screens.length}개 화면 × ${THEMES.length}테마 × before/after`);
  const browser = await chromium.launch({
    executablePath: process.env.VISUAL_CHROME || "/usr/bin/google-chrome",
    args: ["--hide-scrollbars", "--font-render-hinting=none"],
  });
  const clock = kstClock();
  const jobs = screens.flatMap((screen) => THEMES.flatMap((theme) => ["before", "after"].map((side) => ({ screen, theme, side }))));
  let done = 0;
  const shots = await pool(jobs, CONCURRENCY, async (j) => {
    let r;
    try {
      r = await capture(browser, j.side, j.screen, j.theme, clock);
    } catch (e) {
      r = { error: e.message.split("\n")[0] };
    }
    process.stdout.write(`\r  ${++done}/${jobs.length}`);
    return { ...j, ...r };
  });
  process.stdout.write("\n");
  await browser.close();
  fake.close();

  console.log("4/4 비교·리포트");
  fs.rmSync(REPORT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(REPORT_DIR, "img"), { recursive: true });
  const get = (s, t, side) => shots.find((x) => x.screen === s && x.theme === t && x.side === side);
  const results = [];
  for (const screen of screens) {
    for (const theme of THEMES) {
      const before = get(screen, theme, "before");
      const after = get(screen, theme, "after");
      const r = { id: screen.id, title: screen.title, theme, before, after };
      const name = `${screen.id}-${theme}`;
      if (before.png && after.png) {
        const c = compare(before.png, after.png);
        Object.assign(r, { changed: c.changed, diffCount: c.count, sizeChanged: c.sizeChanged, sizes: c.sizes });
        if (c.changed) {
          fs.writeFileSync(path.join(REPORT_DIR, "img", `${name}-before.png`), before.png);
          fs.writeFileSync(path.join(REPORT_DIR, "img", `${name}-diff.png`), c.diffPng);
        }
      } else {
        r.changed = true;
        if (before.png) fs.writeFileSync(path.join(REPORT_DIR, "img", `${name}-before.png`), before.png);
      }
      // after는 대비 문제 확인용으로도 쓰므로 바뀌었거나 대비 미달이 있으면 저장
      if (after.png && (r.changed || after.axe?.violations.length)) {
        fs.writeFileSync(path.join(REPORT_DIR, "img", `${name}-after.png`), after.png);
      }
      results.push(r);
    }
  }
  const file = writeReport(REPORT_DIR, { results, specs, clock, viewport: VIEWPORT });
  // 다른 도구·에이전트가 읽기 쉬운 요약 (이미지 제외)
  const strip = ({ png, ...x }) => x;
  fs.writeFileSync(
    path.join(REPORT_DIR, "results.json"),
    JSON.stringify(results.map((r) => ({ ...r, before: strip(r.before), after: strip(r.after) })), null, 1)
  );
  const changed = results.filter((r) => r.changed).length;
  const violations = results.reduce((n, r) => n + (r.after.axe?.violations.length ?? 0), 0);
  console.log(`  바뀐 화면 ${changed} / ${results.length}, after 대비 미달 ${violations}곳`);
  console.log(`  리포트: ${file}`);
}

const cleanup = () => children.forEach((c) => c.exitCode === null && c.kill());
process.on("exit", cleanup);
process.on("SIGINT", () => process.exit(130));
main()
  .catch((e) => {
    console.error(`\n${e.message}`);
    process.exitCode = 1;
  })
  .finally(cleanup);
