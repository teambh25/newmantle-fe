"use client";
import React from "react";
import { FeedbackEntry, useFeedback } from "@/hooks/useFeedback";
import { excelDefaultButton } from "@/components/excel/messageBox";

interface SurveyFormProps {
  entry: FeedbackEntry;
  startRow?: number;
}

// excel 피드백 창 내용. 셀 모양은 유지하고 동작은 classic과 같다 (docs/archive/ui/feedback/decision.md Dec-5)
const SurveyForm: React.FC<SurveyFormProps> = ({ entry, startRow = 21 }) => {
  const { text, setText, sent, canSend, submit, maxLength } = useFeedback({
    entry,
  });

  return (
    <>
      <div className="excel-row bg-white">
        <div className="sheet-cell-header bg-[#e2e2e2] font-bold text-[#217346]">{startRow}</div>
        <div className="excel-cell col-span-4 flex items-center justify-start font-bold text-[13px] text-[#217346] bg-[#e6f2eb]">
          피드백
        </div>
      </div>

      {sent ? (
        // 보낸 뒤: 안내·입력·보내기 세 행(2~4행)을 셀 병합처럼 합쳐 감사 인사. 바탕·글자색은 평소 셀 그대로 (docs/specs/excel-ui Dec-81)
        <div className="flex bg-white border-b border-[#e1e1e1]">
          <div className="flex flex-col flex-shrink-0">
            <div className="sheet-cell-header min-h-[40px]">{startRow + 1}</div>
            <div className="sheet-cell-header min-h-[88px] border-t border-[#e1e1e1]">{startRow + 2}</div>
            <div className="sheet-cell-header min-h-[40px] border-t border-[#e1e1e1]">{startRow + 3}</div>
          </div>
          <div role="status" className="flex-grow flex items-center justify-center px-3 text-[13px] text-gray-800 text-center break-keep">
            의견 고마워요! 더 나은 게임을 만드는 데 활용할게요.
          </div>
        </div>
      ) : (
        <>
          <div className="excel-row bg-white !flex">
            <div className="sheet-cell-header flex-shrink-0">{startRow + 1}</div>
            <div className="excel-cell border-r-0 justify-start font-normal text-[12px] text-gray-700 flex-grow bg-gray-50 !h-auto py-1 whitespace-normal">
              무엇이든 적어주세요. 게임 개선에 큰 도움이 돼요.
            </div>
          </div>

          <div className="excel-row bg-white !flex !h-auto">
            <div className="sheet-cell-header flex-shrink-0 !h-auto">{startRow + 2}</div>
            <div className="excel-cell border-r-0 p-0 flex-grow !h-auto focus-within:outline focus-within:outline-2 focus-within:outline-[#217346] focus-within:-outline-offset-2 focus-within:z-10 bg-white">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={maxLength}
                rows={4}
                aria-label="피드백 내용"
                placeholder={"예) 오늘 정답 단어 재밌었어요\n유사도 순위가 이상해요\n이런 기능이 있으면 좋겠어요\n버그를 발견했어요"}
                className="w-full resize-none px-3 py-1 outline-none text-[13px] text-gray-800 bg-transparent placeholder:text-gray-400"
              />
            </div>
          </div>

          {/* 글자 수와 보내기를 한 셀에: 왼쪽 글자 수, 오른쪽 엑셀 창 버튼. 셀 하나를 통째로 버튼으로 두면 비활성일 때 빈 머리 칸처럼 보인다 */}
          <div className="excel-row bg-white !flex">
            <div className="sheet-cell-header flex-shrink-0">{startRow + 3}</div>
            <div className="excel-cell border-r-0 justify-between gap-2 font-normal flex-grow bg-white">
              <span className="text-[12px] text-gray-400 tabular-nums">
                {text.length}/{maxLength}
              </span>
              <button onClick={submit} disabled={!canSend} className={`${excelDefaultButton} !py-0.5`}>
                보내기
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
};

export default SurveyForm;
