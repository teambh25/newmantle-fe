// excel 확인 창 모양: 윈도우 메시지 상자처럼 위에 프로그램 이름 줄, 왼쪽에 아이콘, 오른쪽 아래에 회색 버튼.
// excel 화면에서 뜨는 창(포기 확인, 닉네임 설정, 세션 지연)이 같이 써서 모양이 따로 놀지 않게 한다
import React from "react";

export const EXCEL_DIALOG_CLASS =
  "excel-theme gap-0 border border-gray-300 rounded-none max-sm:rounded-none shadow-xl p-0 overflow-hidden max-w-md";

// 버튼은 모두 회색, 기본 선택(엔터로 눌릴 쪽)만 테두리를 진하게. 위험한 쪽을 색으로 칠하지 않는다
const buttonBase =
  "sm:min-w-[5.5rem] px-3 py-1 border bg-[#fdfdfd] text-[13px] text-gray-900 hover:bg-[#e5f1fb] hover:border-[#0078d4] focus-visible:outline-none disabled:text-gray-400 disabled:border-[#d0d0d0] disabled:border disabled:hover:bg-[#fdfdfd]";
export const excelDefaultButton = `${buttonBase} border-gray-600 border-2`;
export const excelButton = `${buttonBase} border-[#d0d0d0]`;

export function ExcelTitleBar() {
  return <div className="bg-white border-b border-gray-200 px-4 py-2 text-[13px] text-gray-800">NewMantle</div>;
}

interface ExcelMessageBodyProps {
  icon: React.ReactNode;
  /** 제목·설명 (DialogTitle·DialogDescription) */
  text: React.ReactNode;
  /** 글 아래, 버튼 위 (입력칸 등) */
  extra?: React.ReactNode;
  buttons: React.ReactNode;
}

export function ExcelMessageBody({ icon, text, extra, buttons }: ExcelMessageBodyProps) {
  return (
    <div className="px-5 pt-5 pb-4 bg-white">
      <div className="flex items-start gap-3">
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
        <div className="min-w-0 flex-1">{text}</div>
      </div>
      {extra}
      <div className="mt-5 flex flex-wrap justify-end gap-2">{buttons}</div>
    </div>
  );
}

export const excelTitleClass = "px-0 text-[15px] font-normal leading-snug text-black";
export const excelDescriptionClass = "mt-1 text-[13px] text-gray-600 leading-relaxed";
