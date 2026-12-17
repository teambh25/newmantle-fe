"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Notification } from "@/static/notifications";
import NoticeBanner from "@/components/classic/NoticeBanner";
import NoticeBar from "@/components/excel/NoticeBar";
import NotificationFeed from "@/components/classic/NotificationFeed";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getTypeLabel } from "@/utils/notifications";
import { applyDraft, newDraft, type NoticeChange, type NoticeDraft } from "@/utils/noticeEdit";

type Main = { sha: string; notices: Notification[] };
type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; main: Main };
type StepLine = { step: string; status: "start" | "done" | "fail" | "warn"; message?: string };
type Deploy =
  | { status: "idle" }
  | { status: "running" | "success" | "fail"; steps: StepLine[]; prUrl?: string; message?: string };

const TYPES: Notification["type"][] = ["update", "etc", "incident"];

const BLOCKED: Record<string, string> = {
  empty: "제목·본문·날짜를 채워 주세요",
  unchanged: "바뀐 내용이 없습니다",
  "unknown-id": "main에 없는 공지입니다. 목록을 다시 불러와 주세요",
};

const STATUS_MARK: Record<StepLine["status"], string> = { start: "…", done: "✓", fail: "✕", warn: "!" };

const fieldClass =
  "w-full rounded-md border border-gray-300 dark:border-zinc-700 bg-white dark:bg-card px-3 py-2 text-sm";

export default function NoticeEditor() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [draft, setDraft] = useState<NoticeDraft>(() => newDraft());
  const [confirming, setConfirming] = useState(false);
  const [deploy, setDeploy] = useState<Deploy>({ status: "idle" });
  const [dark, setDark] = useState(false);

  const loadMain = useCallback(async () => {
    setLoad({ status: "loading" });
    try {
      const body = await fetch("/dev/notices/main").then((r) => r.json());
      if (body.result !== "load") throw new Error(body.message);
      setLoad({ status: "ready", main: { sha: body.sha, notices: body.notices } });
    } catch (e) {
      setLoad({ status: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  useEffect(() => {
    loadMain();
  }, [loadMain]);

  // 다크 미리보기는 저장하지 않고 이 페이지에서만 바꾼다. 나갈 때 원래대로 돌린다
  useEffect(() => {
    const root = document.documentElement;
    const before = root.classList.contains("dark");
    root.classList.toggle("dark", dark);
    return () => {
      root.classList.toggle("dark", before);
    };
  }, [dark]);

  const main = load.status === "ready" ? load.main : null;
  const result = useMemo(() => (main ? applyDraft(main.notices, draft) : null), [main, draft]);
  const preview = result?.ok ? result.notices : main?.notices ?? [];

  const select = (id: string) => {
    const notice = main?.notices.find((n) => n.id === id);
    setDraft(notice ? { ...notice } : newDraft());
  };

  const update = (patch: Partial<NoticeDraft>) => setDraft((d) => ({ ...d, ...patch }));

  async function runDeploy() {
    if (!main || !result?.ok) return;
    setConfirming(false);
    const steps: StepLine[] = [];
    setDeploy({ status: "running", steps });

    let final: { result: string; prUrl?: string; message?: string } | null = null;
    try {
      const res = await fetch("/dev/notices/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseSha: main.sha,
          notices: result.notices,
          change: { kind: result.change.kind, id: result.change.after.id, title: result.change.after.title },
        }),
      });
      for await (const line of readLines(res)) {
        const parsed = JSON.parse(line);
        if ("result" in parsed) final = parsed;
        else {
          steps.push(parsed);
          setDeploy({ status: "running", steps: [...steps] });
        }
      }
    } catch (e) {
      final = { result: "fail", message: e instanceof Error ? e.message : String(e) };
    }

    const prUrl = final?.prUrl ?? steps.find((s) => s.step === "PR 생성" && s.message)?.message;
    const success = final?.result === "success";
    setDeploy({
      status: success ? "success" : "fail",
      steps,
      prUrl,
      message: final?.message ?? "배포 결과를 받지 못했습니다",
    });
    if (success) {
      setDraft(newDraft());
      loadMain();
    }
  }

  if (load.status === "loading") return <p className="p-8 text-sm">main 공지 목록을 불러오는 중…</p>;
  if (load.status === "error") {
    return (
      <div className="p-8 space-y-3 text-sm">
        <p role="alert">{load.message}</p>
        <Button onClick={loadMain}>다시 불러오기</Button>
      </div>
    );
  }

  const deploying = deploy.status === "running";
  const steps = deploy.status === "idle" ? [] : latestPerStep(deploy.steps);
  const failedStep = steps.find((s) => s.status === "fail");

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-6xl p-4 sm:p-8 grid gap-8 lg:grid-cols-2">
        <section aria-label="공지 편집" className="space-y-4">
          <div>
            <h1 className="text-lg font-bold">공지 편집</h1>
            <p className="text-xs text-gray-500 dark:text-zinc-400">main {load.main.sha.slice(0, 7)} 기준</p>
          </div>

          <label className="block space-y-1 text-sm">
            <span>편집할 공지</span>
            <select className={fieldClass} value={draft.id ?? ""} onChange={(e) => select(e.target.value)}>
              <option value="">새 공지</option>
              {[...load.main.notices].reverse().map((n) => (
                <option key={n.id} value={n.id}>
                  {n.id}. {n.title}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span>종류</span>
              <select
                className={fieldClass}
                value={draft.type}
                onChange={(e) => update({ type: e.target.value as Notification["type"] })}
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {getTypeLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>날짜</span>
              <input
                type="date"
                className={fieldClass}
                value={draft.date}
                onChange={(e) => update({ date: e.target.value })}
              />
            </label>
          </div>

          <label className="block space-y-1 text-sm">
            <span>제목</span>
            <input className={fieldClass} value={draft.title} onChange={(e) => update({ title: e.target.value })} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>본문</span>
            <textarea
              className={`${fieldClass} min-h-60`}
              value={draft.content}
              onChange={(e) => update({ content: e.target.value })}
            />
          </label>

          <div className="flex items-center gap-3">
            <Button disabled={!result?.ok || deploying} onClick={() => setConfirming(true)}>
              배포
            </Button>
            {result && !result.ok && (
              <span className="text-xs text-gray-500 dark:text-zinc-400">{BLOCKED[result.reason]}</span>
            )}
          </div>

          {deploy.status !== "idle" && (
            <section aria-label="배포 진행" className="space-y-2 text-sm">
              <ol className="space-y-1">
                {steps.map((s) => (
                  <li key={s.step}>
                    {STATUS_MARK[s.status]} {s.step}
                    {s.message && s.status !== "fail" && (
                      <span className="text-gray-500 dark:text-zinc-400"> · {s.message}</span>
                    )}
                  </li>
                ))}
              </ol>
              {deploy.prUrl && (
                <p>
                  PR:{" "}
                  <a href={deploy.prUrl} target="_blank" rel="noreferrer" className="underline">
                    {deploy.prUrl}
                  </a>
                </p>
              )}
              {deploy.status === "success" && <p>배포가 끝났습니다. dev는 push하지 않았습니다.</p>}
              {deploy.status === "fail" && (
                <div
                  role="alert"
                  className="rounded-md border border-red-300 p-3 text-red-700 dark:text-red-300 whitespace-pre-line"
                >
                  <p className="font-bold">{failedStep?.step ?? "배포"}에서 멈췄습니다</p>
                  <p>{failedStep?.message ?? deploy.message}</p>
                </div>
              )}
            </section>
          )}
        </section>

        <section aria-label="미리보기" className="space-y-6 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">미리보기</h2>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} />
              다크
            </label>
          </div>
          <section aria-label="메인 띠 미리보기" className="space-y-2">
            <h3 className="text-sm text-gray-500 dark:text-zinc-400">메인 띠 (classic · excel)</h3>
            <div className="border border-gray-200 dark:border-zinc-800">
              <NoticeBanner notices={preview} preview />
            </div>
            <div className="border border-gray-200 dark:border-zinc-800">
              <NoticeBar notices={preview} preview />
            </div>
          </section>
          <section aria-label="공지 목록 미리보기" className="space-y-2">
            <h3 className="text-sm text-gray-500 dark:text-zinc-400">/notices 목록</h3>
            <NotificationFeed notices={preview} />
          </section>
        </section>
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>main에 배포할까요?</DialogTitle>
            <DialogDescription>배포하면 바로 모든 사용자에게 보입니다.</DialogDescription>
          </DialogHeader>
          {result?.ok && <ChangeSummary change={result.change} />}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)}>
              취소
            </Button>
            <Button onClick={runDeploy}>배포</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// 같은 단계의 start·done 줄이 함께 오므로 단계마다 마지막 상태만 보여 준다
function latestPerStep(lines: StepLine[]): StepLine[] {
  const byStep = new Map<string, StepLine>();
  for (const line of lines) {
    const prev = byStep.get(line.step);
    // warn은 단계가 끝난 상태를 덮지 않고 메시지만 남긴다
    byStep.set(line.step, line.status === "warn" && prev ? { ...prev, message: line.message } : line);
  }
  return Array.from(byStep.values());
}

function ChangeSummary({ change }: { change: NoticeChange }) {
  const { after } = change;
  const before = change.kind === "update" ? change.before : null;
  const row = (label: string, b: string | undefined, a: string) => (
    <tr className="align-top">
      <th className="pr-3 py-1 text-left font-normal text-gray-500 dark:text-zinc-400 whitespace-nowrap">{label}</th>
      <td className="py-1 whitespace-pre-line break-keep">
        {b !== undefined && b !== a ? (
          <>
            <del className="text-gray-500 dark:text-zinc-400">{b}</del>
            <br />
            {a}
          </>
        ) : (
          a
        )}
      </td>
    </tr>
  );
  return (
    <div className="max-h-80 overflow-y-auto text-sm">
      <p className="mb-2 font-bold">
        {change.kind === "add" ? "새 공지 추가" : "공지 수정"} (id {after.id})
      </p>
      <table>
        <tbody>
          {row("종류", before ? getTypeLabel(before.type) : undefined, getTypeLabel(after.type))}
          {row("날짜", before?.date, after.date)}
          {row("제목", before?.title, after.title)}
          {row("본문", before?.content, after.content)}
        </tbody>
      </table>
    </div>
  );
}

async function* readLines(res: Response): AsyncGenerator<string> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const line of parts) if (line.trim()) yield line;
    if (done) break;
  }
  if (buffer.trim()) yield buffer;
}
