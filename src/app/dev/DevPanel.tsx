"use client";
// 개발 전용: 가짜 단어 목록·실패 화면을 정하고 메인으로 이동 (docs/archive/ui/dev-page/plan.md)
import { useEffect } from "react";
import { getKSTDateString } from "@/utils/date";
import { RULE_MODAL_SEEN_KEY } from "@/hooks/useRuleIntroModal";
import { SCENARIOS, Scenario } from "./fixtures";
import { TARGET_LABELS, writeFaults, writeSessionStall, type FaultTarget } from "./faults";
import { markLatestNoticeSeen } from "@/hooks/useLastSeenNotice";
import { LAST_SEEN_NOTICE_KEY } from "@/utils/notifications";

const GAME_KEY = "newmantle_game_data";
const FAULT_TARGETS = Object.keys(TARGET_LABELS) as FaultTarget[];

function goHome() {
  window.location.href = "/";
}

/** 그 요청들이 다음에 차례로 실패하도록 해 두고 메인으로. 힌트·초성·포기는 버튼이 눌리도록 기록을 비운다 (20위 안 단어가 있으면 힌트가 꺼짐) */
function armFaults(targets: FaultTarget[]) {
  if (targets.some((t) => t !== "guess")) localStorage.removeItem(GAME_KEY);
  localStorage.setItem(RULE_MODAL_SEEN_KEY, "1");
  writeFaults(targets);
  goHome();
}

function seed(s: Scenario) {
  // 포기한 정답 항목은 입력이 아니므로 세지 않음
  const attempts = s.words.filter((x) => x.attempt > 0 && !(s.givenUp && x.correct)).length;
  localStorage.setItem(
    GAME_KEY,
    JSON.stringify({
      submittedWords: s.words,
      attempts,
      solvedAttempts: s.solved || s.givenUp ? attempts : null,
      gameCompleted: !!(s.solved || s.givenUp),
      lastPlayedDate: getKSTDateString(),
      hintUsed: s.words.filter((x) => x.attempt === -1 && x.rank > 0).length,
      givenUp: !!s.givenUp,
      initialConsonantHintUsed: s.words.some((x) => x.attempt === -1 && x.rank === 0),
      // 결과창의 걸린 시간 확인용
      firstActionAt: Date.now() - 8 * 60_000,
      endedAt: s.solved || s.givenUp ? Date.now() : null,
    }),
  );
  localStorage.setItem(RULE_MODAL_SEEN_KEY, "1");
  goHome();
}

/** 최신 공지를 안 읽음(마지막 본 id를 0으로) 또는 읽음으로 두고 메인으로. classic 띠, excel 상태 표시줄 알림 확인용 */
function setNoticeUnread(unread: boolean) {
  if (unread) localStorage.setItem(LAST_SEEN_NOTICE_KEY, "0");
  else markLatestNoticeSeen();
  localStorage.setItem(RULE_MODAL_SEEN_KEY, "1");
  goHome();
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-bold">{title}</h2>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
      {children}
    </section>
  );
}

const ROW = "block w-full text-left border rounded px-3 py-2 hover:bg-gray-50";

export default function DevPanel() {
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("s");
    const s = SCENARIOS.find((x) => x.id === id);
    if (s) seed(s);
  }, []);

  return (
    <main className="max-w-md mx-auto p-4 space-y-8">
      <h1 className="text-lg font-bold">화면 확인 (개발 전용)</h1>

      <Section title="단어 목록" description="누르면 오늘 게임 기록을 가짜 목록으로 덮어쓰고 메인으로 이동합니다.">
        {SCENARIOS.map((s) => (
          <button key={s.id} onClick={() => seed(s)} className={ROW}>
            {s.label}
          </button>
        ))}
        <button
          onClick={() => {
            localStorage.removeItem(GAME_KEY);
            goHome();
          }}
          className={`${ROW} text-red-600 hover:bg-red-50`}
        >
          기록 지우기
        </button>
      </Section>

      <Section
        title="실패 화면"
        description="누르면 그 요청이 다음 한 번 실패하도록 해 두고 메인으로 이동합니다. 힌트·초성 힌트·포기는 기록을 비우고 시작합니다. 없는 단어는 직접 입력해 보세요."
      >
        {FAULT_TARGETS.map((target) => (
          <button key={target} onClick={() => armFaults([target])} className={ROW}>
            {TARGET_LABELS[target]} 실패
          </button>
        ))}
        {/* 연속 2번 실패하면 서버 문제 토스트 (progress-card/plan.md 3) */}
        <button onClick={() => armFaults(["guess", "guess"])} className={ROW}>
          단어 제출 2번 연속 실패 (토스트)
        </button>
      </Section>

      <Section
        title="로그인 장애"
        description="테스트 계정으로 로그인한 상태에서 씁니다. 켜면 끌 때까지 세션 확인이 끝나지 않습니다. 메인에서 단어를 내면 잠시 뒤 묻는 창이 뜹니다. 다시 시도를 확인하려면 왼쪽 아래 DEV 표시에서 먼저 끄세요."
      >
        <button
          onClick={() => {
            localStorage.setItem(RULE_MODAL_SEEN_KEY, "1");
            writeSessionStall(true);
            goHome();
          }}
          className={ROW}
        >
          세션 확인 멈춤 켜기
        </button>
      </Section>

      <Section title="새 공지" description="누르면 최신 공지를 안 읽음 / 읽음으로 두고 메인으로 이동합니다. 안 읽음이면 classic은 맨 위 띠, excel은 상태 표시줄 왼쪽에 알림이 뜹니다.">
        <button onClick={() => setNoticeUnread(true)} className={ROW}>
          최신 공지 안 읽음으로
        </button>
        <button onClick={() => setNoticeUnread(false)} className={ROW}>
          최신 공지 읽음으로
        </button>
      </Section>

    </main>
  );
}
