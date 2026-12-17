// 공지 배포 스크립트. 편집 페이지(/dev/notices)의 개발 전용 API가 실행한다
//
//   node scripts/notice/deploy.mjs load                     # main의 공지 목록과 커밋을 출력
//   node scripts/notice/deploy.mjs deploy --input <file>    # 배포
//   node scripts/notice/deploy.mjs deploy --input <file> --dry-run [--base <ref>] [--also-touch <path>]
//
// input: { baseSha, notices, change: { kind: "add" | "update", id, title } }
//   baseSha: 편집 페이지가 불러온 main 커밋. 그 사이 main이 바뀌었으면 덮어쓰지 않고 멈춘다
// 출력: 한 줄에 JSON 하나. { step, status: "start" | "done" | "fail" | "warn", message } 뒤에 마지막 줄 { result, ... }
//
// main에는 공지 데이터 파일 하나만 바뀌어야 한다. 어긋나면 그 자리에서 멈추고, 되돌리기(revert, force push)는 하지 않는다.
// 사용자의 작업 트리(저장소 루트)는 마지막 dev merge 외에는 건드리지 않고, 공지 수정은 임시 worktree에서 한다.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  NOTICE_DATA_PATH,
  checkChangedFiles,
  checkDevMerge,
  checkIds,
  checkMainAfterMerge,
  checkPr,
  serializeNotices,
} from "../../src/utils/noticeDeploy.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SITE = "https://newmantle.kr";
const DEPLOY_TIMEOUT_MS = 10 * 60 * 1000;
const POLL_MS = 15 * 1000;

class Stop extends Error {}

const emit = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

function run(cmd, args, cwd = ROOT) {
  return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function lines(out) {
  return out ? out.split("\n").filter(Boolean) : [];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function step(name, fn) {
  emit({ step: name, status: "start" });
  try {
    const message = await fn();
    emit({ step: name, status: "done", ...(message ? { message } : {}) });
  } catch (e) {
    const message = e instanceof Stop ? e.message : `${e.message}${e.stderr ? `\n${e.stderr}` : ""}`.trim();
    emit({ step: name, status: "fail", message });
    throw new Stop(message);
  }
}

function stopIf(problem) {
  if (problem) throw new Stop(problem);
}

function args() {
  const [mode, ...rest] = process.argv.slice(2);
  const opts = { mode, dryRun: false, base: "origin/main" };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--dry-run") opts.dryRun = true;
    else if (rest[i] === "--input") opts.input = rest[++i];
    else if (rest[i] === "--base") opts.base = rest[++i];
    else if (rest[i] === "--also-touch") opts.alsoTouch = rest[++i];
  }
  return opts;
}

function readNoticesAt(ref) {
  return JSON.parse(run("git", ["show", `${ref}:${NOTICE_DATA_PATH}`]));
}

function load() {
  run("git", ["fetch", "--quiet", "origin", "main"]);
  const sha = run("git", ["rev-parse", "origin/main"]);
  let notices;
  try {
    notices = readNoticesAt(sha);
  } catch {
    throw new Stop(`main에 ${NOTICE_DATA_PATH}가 없습니다. 공지 데이터 분리가 main에 나간 뒤에 쓸 수 있습니다`);
  }
  return { sha, notices };
}

function rulesetActive() {
  const list = JSON.parse(run("gh", ["api", "repos/{owner}/{repo}/rulesets"]));
  const rule = list.find((r) => r.name === "protect main");
  return rule?.enforcement === "active";
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
}

async function deploy(opts) {
  const input = JSON.parse(fs.readFileSync(opts.input, "utf8"));
  const { notices, change } = input;
  const ctx = {};

  try {
    await step("준비", () => {
      if (opts.base === "origin/main") run("git", ["fetch", "--quiet", "origin", "main"]);
      ctx.mainBefore = run("git", ["rev-parse", opts.base]);
      if (!opts.dryRun && input.baseSha !== ctx.mainBefore) {
        throw new Stop("편집 페이지를 연 뒤 main이 바뀌었습니다. 공지 목록을 다시 불러온 뒤 배포하세요");
      }
      if (!opts.dryRun && !rulesetActive()) {
        emit({ step: "준비", status: "warn", message: 'ruleset "protect main"이 Active가 아닙니다' });
      }
      ctx.branch = `notice/${change.id}-${Date.now()}`;
      ctx.dir = fs.mkdtempSync(path.join(os.tmpdir(), "newmantle-notice-"));
      fs.rmdirSync(ctx.dir);
      run("git", ["worktree", "add", "--quiet", "-b", ctx.branch, ctx.dir, ctx.mainBefore]);
      // tsc·테스트용. /node_modules는 .gitignore에 있어 git status에 잡히지 않는다
      fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(ctx.dir, "node_modules"));
      return `main ${ctx.mainBefore.slice(0, 7)} 기준`;
    });

    await step("공지 반영", () => {
      fs.writeFileSync(path.join(ctx.dir, NOTICE_DATA_PATH), serializeNotices(notices));
      if (opts.dryRun && opts.alsoTouch) fs.appendFileSync(path.join(ctx.dir, opts.alsoTouch), "\n");
    });

    await step("커밋 전 검사", () => {
      const files = [
        ...lines(run("git", ["diff", "--name-only", "HEAD"], ctx.dir)),
        ...lines(run("git", ["ls-files", "--others", "--exclude-standard"], ctx.dir)),
      ];
      stopIf(checkChangedFiles(files));
      stopIf(checkIds(readNoticesAt(ctx.mainBefore), notices));
      run(path.join(ROOT, "node_modules/.bin/tsc"), ["--noEmit"], ctx.dir);
      run(path.join(ROOT, "node_modules/.bin/vitest"), ["run", "src/utils/notifications.test.ts", "src/app/notices"], ctx.dir);
    });

    await step("커밋", () => {
      const verb = change.kind === "add" ? "추가" : "수정";
      run("git", ["add", "--", NOTICE_DATA_PATH], ctx.dir);
      run("git", ["commit", "--quiet", "-m", `chore: 공지 ${verb} - ${change.title}`], ctx.dir);
      ctx.commit = run("git", ["rev-parse", "HEAD"], ctx.dir);
    });

    if (opts.dryRun) {
      emit({ result: "dry-run" });
      return;
    }

    await step("PR 생성", () => {
      run("git", ["push", "--quiet", "-u", "origin", ctx.branch], ctx.dir);
      const verb = change.kind === "add" ? "추가" : "수정";
      ctx.prUrl = run("gh", [
        "pr", "create", "--base", "main", "--head", ctx.branch,
        "--title", `chore: 공지 ${verb} - ${change.title}`,
        "--body", `공지 편집 페이지에서 배포한 공지 ${verb}입니다. 바뀐 파일은 \`${NOTICE_DATA_PATH}\` 하나입니다.`,
      ], ctx.dir);
      return ctx.prUrl;
    });

    await step("PR 검사", () => {
      const pr = JSON.parse(run("gh", ["pr", "view", ctx.prUrl, "--json", "baseRefName,files,headRefOid"]));
      stopIf(checkPr({ baseRefName: pr.baseRefName, files: pr.files.map((f) => f.path) }));
      if (pr.headRefOid !== ctx.commit) throw new Stop("PR 검사: PR의 커밋이 방금 만든 커밋과 다릅니다");
    });

    await step("merge", () => {
      // 브랜치가 worktree에 체크아웃돼 있으면 --delete-branch가 실패하므로 worktree부터 지운다
      removeWorktree(ctx);
      run("gh", ["pr", "merge", ctx.prUrl, "--squash", "--delete-branch", "--match-head-commit", ctx.commit]);
    });

    await step("main 검사", () => {
      run("git", ["fetch", "--quiet", "origin", "main"]);
      ctx.mainAfter = run("git", ["rev-parse", "origin/main"]);
      const commitCount = Number(run("git", ["rev-list", "--count", `${ctx.mainBefore}..${ctx.mainAfter}`]));
      const files = lines(run("git", ["diff", "--name-only", ctx.mainBefore, ctx.mainAfter]));
      stopIf(checkMainAfterMerge({ commitCount, files }));
    });

    await step("배포 확인", async () => {
      const deadline = Date.now() + DEPLOY_TIMEOUT_MS;
      while (Date.now() < deadline) {
        const deployments = JSON.parse(
          run("gh", ["api", `repos/{owner}/{repo}/deployments?sha=${ctx.mainAfter}&environment=Production`])
        );
        if (deployments[0]) {
          const [status] = JSON.parse(run("gh", ["api", `repos/{owner}/{repo}/deployments/${deployments[0].id}/statuses`]));
          if (status?.state === "success") break;
          if (status?.state === "failure" || status?.state === "error") throw new Stop("Production 배포가 실패했습니다");
        }
        await sleep(POLL_MS);
      }
      if (Date.now() >= deadline) throw new Stop("10분 안에 Production 배포가 끝나지 않았습니다");

      for (let i = 0; i < 8; i++) {
        const html = await fetch(`${SITE}/notices`, { cache: "no-store" }).then((r) => r.text());
        if (html.includes(escapeHtml(change.title))) return `${SITE}/notices에 반영됨`;
        await sleep(POLL_MS);
      }
      throw new Stop("배포는 끝났지만 사이트 /notices에서 공지 제목을 찾지 못했습니다");
    });

    await step("dev에 합치기", () => {
      const branch = run("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
      const mainOnlyFiles = lines(run("git", ["diff", "--name-only", "HEAD...origin/main"]));
      const dataFileDirty = run("git", ["status", "--porcelain", "--", NOTICE_DATA_PATH]) !== "";
      stopIf(checkDevMerge({ branch, mainOnlyFiles, dataFileDirty }));
      try {
        run("git", ["merge", "--no-edit", "origin/main"]);
      } catch (e) {
        const reason = String(e.stderr ?? e.message ?? "");
        // merge가 시작도 못 했으면(작업 트리 변경 등) 되돌릴 것이 없고, abort 실패가 원래 이유를 가린다
        let merging = true;
        try {
          run("git", ["rev-parse", "-q", "--verify", "MERGE_HEAD"]);
        } catch {
          merging = false;
        }
        if (merging) run("git", ["merge", "--abort"]);
        throw new Stop(`dev merge에 실패했습니다${merging ? "(충돌로 취소함)" : ""}. 손으로 합쳐 주세요\n${reason}`.trim());
      }
      return "dev는 push하지 않았습니다";
    });

    emit({ result: "success", prUrl: ctx.prUrl, mainSha: ctx.mainAfter });
  } finally {
    removeWorktree(ctx);
  }
}

function removeWorktree(ctx) {
  if (!ctx.dir || !fs.existsSync(ctx.dir)) return;
  run("git", ["worktree", "remove", "--force", ctx.dir]);
  // 배포 전에 멈췄으면 로컬 브랜치만 지운다. push한 브랜치와 PR은 남겨 두고 알린다
  if (!ctx.prUrl) run("git", ["branch", "-D", ctx.branch]);
}

const opts = args();
try {
  if (opts.mode === "load") emit({ result: "load", ...load() });
  else if (opts.mode === "deploy" && opts.input) await deploy(opts);
  else throw new Stop("사용법: deploy.mjs load | deploy --input <file> [--dry-run]");
} catch (e) {
  emit({ result: "fail", message: e.message });
  process.exitCode = 1;
}
