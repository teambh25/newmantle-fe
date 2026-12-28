import React from "react";
import type { AnswerData } from "@/utils/api";
import type { DailyResult } from "@/types/stats";
import { formatElapsed, scoreText } from "@/utils/gameResult";
import { DistributionRow } from "./DistributionRow";

// 결과 블록: 엑셀 레코드처럼 "항목 | 값" 행. 항목은 시도 칸, 값은 단어 칸
// 정답 글자는 맞힘 녹색, 포기 회색. 녹색은 내 성취, 파랑은 링크에만 쓴다

interface GameResultProps {
  /** 첫 행 번호 */
  startRow: number;
  rows: ResultRows;
  givenUp: boolean;
  attempts: number;
  hints: number;
  /** 걸린 시간(ms). 모르면 null */
  elapsed: number | null;
  /** 오늘의 통계. 기다리는 중이거나 못 받았으면 null */
  daily: DailyResult | null;
  onShareImage: () => void;
  onShareText: () => void;
  onFeedbackOpen: () => void;
}

export interface ResultRows {
  answer: AnswerData | null;
  explanation: string;
  /** 성적 행의 값. 빈 글자면 기다리는 중이라 자리만, null이면 행이 없다 */
  score: string | null;
  distribution: boolean;
  /** 결과 블록이 차지하는 행 수 */
  count: number;
}

interface ResultRowsInput {
  givenUp: boolean;
  answer: AnswerData | null;
  daily: DailyResult | null;
  dailyPending: boolean;
  streak: number | null;
}

/** 어떤 행이 있는지. 아래 표의 행 번호도 여기서 정해진다 */
export function resultRows({ givenUp, answer, daily, dailyPending, streak }: ResultRowsInput): ResultRows {
  const explanation = [answer?.tag ? `[${answer.tag}]` : null, answer?.description].filter(Boolean).join(" ");
  const text = givenUp ? null : scoreText({ solveOrder: daily?.solve_order ?? null, streak });
  // 순번이 오면 바뀔 수 있어 통계가 올 때까지 글자는 비워 둔다
  const score = text !== null && dailyPending ? "" : text;
  const distribution = !givenUp && (dailyPending || !!daily?.distribution);
  // 정답, 기록, 기타는 늘 있다
  const count = 3 + [explanation, score !== null, distribution].filter(Boolean).length;
  return { answer, explanation, score, distribution, count };
}

/** 항목 | 값 한 행. 모바일은 값 칸이 좁아서 순위·유사도 칸까지 넓힌다 (Dec-44) */
function Row({ row, label, children, valueClass = "" }: { row: number; label: string; children: React.ReactNode; valueClass?: string }) {
  return (
    <div className="excel-row">
      <div className="sheet-cell-header">{row}</div>
      <div className="excel-cell justify-center text-center text-[13px] text-gray-500 bg-[#f8f9fa] whitespace-nowrap">{label}</div>
      <div className={`excel-cell max-sm:col-span-3 !h-auto min-w-0 text-sm ${valueClass}`}>{children}</div>
      <div className="excel-cell max-sm:hidden" />
      <div className="excel-cell max-sm:hidden" />
    </div>
  );
}

/** 엑셀 하이퍼링크처럼 파란 밑줄. 누르는 영역은 칸 높이만큼 */
const LINK =
  "min-h-[40px] whitespace-nowrap px-2 text-[13px] text-[#0563c1] underline underline-offset-2 hover:bg-[#e5f1fb]";

export function GameResult({
  startRow,
  rows: { answer, explanation, score, distribution },
  givenUp,
  attempts,
  hints,
  elapsed,
  daily,
  onShareImage,
  onShareText,
  onFeedbackOpen,
}: GameResultProps) {
  let row = startRow;
  const record = [`${attempts}회`, hints > 0 ? `힌트 ${hints}번` : "힌트 없음", elapsed === null ? null : formatElapsed(elapsed)];

  return (
    <>
      <Row row={row++} label="정답">
        <span className={`font-bold ${givenUp ? "text-gray-600" : "text-[#217346]"}`}>{answer?.word ?? ""}</span>
        {daily?.success_rate != null && (
          <span className="ml-2 whitespace-nowrap text-[13px] text-gray-500">정답률 {daily.success_rate}%</span>
        )}
      </Row>
      {explanation && (
        <Row row={row++} label="예문" valueClass="py-2 text-[13px] text-gray-700 break-keep whitespace-normal">
          {explanation}
        </Row>
      )}
      <Row row={row++} label="기록">
        {record.filter(Boolean).join(" · ")}
      </Row>
      {score !== null && (
        <Row row={row++} label="성적" valueClass="text-[#217346]">
          {score}
        </Row>
      )}
      {distribution && <DistributionRow rowNumber={row++} distribution={daily?.distribution ?? null} topPercent={daily?.top_percent ?? null} />}
      <Row row={row++} label="기타" valueClass="!px-1 !py-0">
        <button type="button" onClick={onShareImage} className={LINK}>
          이미지 공유
        </button>
        <button type="button" onClick={onShareText} className={LINK}>
          텍스트 공유
        </button>
        <button type="button" onClick={onFeedbackOpen} aria-haspopup="dialog" className={LINK}>
          피드백
        </button>
      </Row>
    </>
  );
}
