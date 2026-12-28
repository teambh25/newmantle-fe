"use client";
import { ChevronRight, Image as ImageIcon, MessageSquare, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { AnswerData } from "@/utils/api";
import type { DailyResult } from "@/types/stats";
import { formatElapsed, resultTitle, resultTitleText } from "@/utils/gameResult";
import { DistributionChart, DistributionPlaceholder } from "./DistributionChart";

interface ResultDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  givenUp: boolean;
  attempts: number;
  hints: number;
  /** 걸린 시간(ms). 모르면 null */
  elapsed: number | null;
  answer: AnswerData | null;
  streak: number | null;
  /** 오늘의 통계. 기다리는 중이거나 못 받았으면 null */
  daily: DailyResult | null;
  dailyLoading: boolean;
  /** 로그인하면 이어지는 기록이 있음을 알릴 게스트인지 */
  isGuest: boolean;
  /** 맞힌 순간에 열렸는지. 이때만 그래프를 움직인다 */
  celebrate: boolean;
  onLogin: () => void;
  onShareImage: () => void;
  onShareText: () => void;
  onFeedback: () => void;
}

// 정답은 흰 배경 + 메인 색(파랑) 포인트, 포기는 축하 색 없이 회색
const TONE = {
  solved: { title: "text-blue-700 dark:text-blue-300", badge: "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300" },
  givenUp: { title: "text-gray-700 dark:text-zinc-250", badge: "bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-zinc-400" },
};

export function ResultDialog({
  open,
  onOpenChange,
  givenUp,
  attempts,
  hints,
  elapsed,
  answer,
  streak,
  daily,
  dailyLoading,
  isGuest,
  celebrate,
  onLogin,
  onShareImage,
  onShareText,
  onFeedback,
}: ResultDialogProps) {
  const tone = TONE[givenUp ? "givenUp" : "solved"];
  const title = resultTitle({ givenUp, solveOrder: daily?.solve_order ?? null, streak });
  const record = [hints > 0 ? `힌트 ${hints}번` : "힌트 없음", elapsed === null ? null : formatElapsed(elapsed)].filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* 넘치면 안에서 스크롤 */}
      <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
        {/* 화면에 보이는 첫 줄은 축하 문구라, 창 이름은 스크린 리더용으로 따로 둔다 */}
        <DialogTitle className="sr-only">게임 결과</DialogTitle>

        <div className="pt-2 text-center">
          <p className={`text-xl font-bold ${tone.title}`}>{resultTitleText(title)}</p>
          <p className="mt-1 text-[15px] text-gray-700 dark:text-zinc-250">
            <strong className="font-bold text-gray-900 dark:text-zinc-250">{attempts}번</strong> 시도 · {record.join(" · ")}
          </p>
        </div>

        {/* 정답은 날짜 제목에 크게 있으므로 강조하지 않는다 */}
        {answer && (
          <div className="rounded-lg bg-gray-50 dark:bg-zinc-800/50 px-4 py-3 text-sm text-left break-keep">
            <p className="flex flex-wrap items-center gap-2">
              {answer.tag && <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${tone.badge}`}>{answer.tag}</span>}
              <span className="font-semibold text-gray-900 dark:text-zinc-250">{answer.word}</span>
              {daily && (
                <span className="ml-auto text-[13px] text-gray-500 dark:text-zinc-400">
                  {daily.success_rate === null ? (
                    "집계 중"
                  ) : (
                    <>
                      정답률 <strong className="font-semibold text-gray-900 dark:text-zinc-250">{daily.success_rate}%</strong>
                    </>
                  )}
                </span>
              )}
            </p>
            {answer.description && <p className="mt-1.5 text-gray-600 dark:text-zinc-400">{answer.description}</p>}
          </div>
        )}

        {!givenUp &&
          (daily?.distribution ? (
            <DistributionChart distribution={daily.distribution} topPercent={daily.top_percent} animate={celebrate} />
          ) : (
            dailyLoading && <DistributionPlaceholder />
          ))}

        <div className="-mb-2 flex flex-col items-center gap-2.5">
          {isGuest && !givenUp && (
            <p className="text-center text-[13px] text-gray-500 dark:text-zinc-400">
              <a href="/login" onClick={onLogin} className="text-blue-700 dark:text-blue-300 underline underline-offset-[3px]">
                로그인
              </a>
              {streak !== null && streak >= 2 ? `하고 ${streak}일 연속 기록을 이어 가세요` : "하고 오늘 기록부터 쌓아 보세요"}
            </p>
          )}
          <div className="flex justify-center gap-2">
            <Button variant="outline" size="sm" onClick={onShareImage} className="text-gray-700 dark:text-zinc-250">
              <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
              이미지로 공유
            </Button>
            <Button variant="outline" size="sm" onClick={onShareText} className="text-gray-700 dark:text-zinc-250">
              <Share2 className="mr-1.5 h-3.5 w-3.5" />
              글로 공유
            </Button>
          </div>
          <Button variant="ghost" size="sm" onClick={onFeedback} className="h-8 text-[13px] text-gray-500 dark:text-zinc-400">
            <MessageSquare className="mr-1.5 h-[13px] w-[13px]" />
            피드백 보내기
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ResultStripProps {
  givenUp: boolean;
  attempts: number;
  onReopen: () => void;
}

/** 날짜·정답 제목과 입력창 사이 완료 표시. 줄 전체가 버튼 */
export function ResultStrip({ givenUp, attempts, onReopen }: ResultStripProps) {
  return (
    <button
      type="button"
      onClick={onReopen}
      className="group mx-auto mb-3 flex w-fit items-center gap-1.5 text-sm sm:text-base"
    >
      <span className="text-gray-700 dark:text-zinc-250">
        {givenUp ? `${attempts}번 시도 후 포기했어요` : `${attempts}번째 시도에 정답을 맞혔어요`}
      </span>
      <span aria-hidden="true" className="text-gray-300 dark:text-zinc-450">·</span>
      <span className="flex items-center whitespace-nowrap text-gray-500 dark:text-zinc-400 group-hover:text-gray-700 dark:group-hover:text-zinc-250">
        결과창 보기
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  );
}
