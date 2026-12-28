"use client";
import React from "react";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FeedbackEntry, useFeedback } from "@/hooks/useFeedback";

// 피드백 창 내용 (docs/archive/ui/feedback/plan.md). 투표 없이 바로 입력, KST 날짜당 1회.
// 보낸 뒤에도 제목은 그대로 두고, 안내 문장과 입력칸 자리만 가운데 정렬 감사 문구로 바뀐다
const SurveyForm: React.FC<{ entry: FeedbackEntry }> = ({ entry }) => {
  const { text, setText, sent, canSend, submit, maxLength } = useFeedback({
    entry,
  });

  const header = (
    <DialogHeader>
      <DialogTitle className="flex items-center gap-2">
        <MessageSquare className="text-brand" size={20} aria-hidden="true" />
        피드백
      </DialogTitle>
      {!sent && (
        <DialogDescription>
          불편한 점, 바라는 점 무엇이든 적어주세요. 보내주신 의견은 게임을 개선하는 데 큰 도움이 돼요.
        </DialogDescription>
      )}
    </DialogHeader>
  );

  if (sent) {
    return (
      <div className="grid gap-4">
        {header}
        <div role="status" className="py-6 text-center">
          <p className="font-semibold text-gray-800 dark:text-foreground">의견 보내주셔서 고마워요!</p>
          <DialogDescription className="mt-1">더 나은 게임을 만드는 데 활용할게요.</DialogDescription>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {header}
      <div>
        {/* 게임 입력창과 같은 테두리·포커스. 다크 창은 이미 카드색이라 입력칸 바탕은 한 단계 어둡게 둬야 면으로 보인다 */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={maxLength}
          rows={4}
          aria-label="피드백 내용"
          placeholder={"예) 오늘 정답 단어 재밌었어요\n유사도 순위가 이상해요\n이런 기능이 있으면 좋겠어요\n버그를 발견했어요"}
          className="w-full resize-none rounded-md border border-slate-300 shadow-[0_1px_3px_rgba(0,0,0,0.06)] dark:border-input dark:shadow-none bg-white dark:bg-background px-3 py-2 text-base sm:text-sm placeholder:text-sm placeholder:text-gray-400 dark:placeholder:text-zinc-450 focus-visible:outline-none focus-visible:border-gray-900 dark:focus-visible:border-zinc-250 focus-visible:ring-[0.5px] focus-visible:ring-gray-900 dark:focus-visible:ring-zinc-250"
        />
        <p className="text-right text-xs text-gray-400 dark:text-zinc-450">
          {text.length}/{maxLength}
        </p>
      </div>
      <Button
        onClick={submit}
        disabled={!canSend}
        className="w-full sm:w-auto sm:justify-self-end bg-brand-solid text-white hover:bg-brand-solid-hover border border-input dark:border-transparent"
      >
        보내기
      </Button>
    </div>
  );
};

export default SurveyForm;
