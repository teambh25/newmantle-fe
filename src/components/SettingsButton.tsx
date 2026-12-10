"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Settings, X, Palette, Megaphone, User, LayoutPanelTop, MessageSquare, Link2, type LucideIcon } from "lucide-react";
import { useAuthUser } from "@/hooks/useAuthUser";
import { UITheme } from "@/hooks/useUITheme";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import ClassicSurveyForm from "@/components/classic/SurveyForm";
import ExcelSurveyContent from "@/components/excel/SurveyForm";
import SettingsTooltip from "@/components/SettingsTooltip";
import type { ExcelProgressView, ProgressView } from "@/utils/progressView";
import { readIncludeLink, writeIncludeLink } from "@/utils/shareLinkSetting";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Option<T extends string> = { value: T; label: string };

const THEME_OPTIONS: Option<UITheme>[] = [
  { value: "classic", label: "기본" },
  { value: "excel", label: "엑셀" },
];

/** 보기 방식: 왼쪽이 게이지가 있는 쪽(classic 진행 상황 카드, excel 순위 그래프), 오른쪽이 상단바 */
const VIEW_OPTIONS = {
  classic: [
    { value: "card", label: "카드" },
    { value: "bar", label: "표" },
  ] as Option<ProgressView>[],
  excel: [
    { value: "chart", label: "차트" },
    { value: "bar", label: "표" },
  ] as Option<ExcelProgressView>[],
};

type ShareLinkChoice = "include" | "exclude";
const SHARE_LINK_OPTIONS: Option<ShareLinkChoice>[] = [
  { value: "include", label: "포함" },
  { value: "exclude", label: "제외" },
];

interface SettingsButtonProps {
  theme: UITheme;
  variant?: "classic" | "excel";
  /** 메인 화면에서만 넘긴다. 없으면 테마 줄을 그리지 않는다 (하위 페이지는 바꿔도 보이는 변화가 없다) */
  onThemeChange?: (theme: UITheme) => void;
  /** 메인 화면에서만 넘긴다. 없으면 보기 방식 줄을 그리지 않는다 */
  progressView?: {
    view: ProgressView | ExcelProgressView;
    onChange: (view: ProgressView | ExcelProgressView) => void;
  };
  /** 설정 안내 말풍선. 순서는 메인이 정한다 */
  tooltip?: { show: boolean; onDismiss: () => void };
  /** 메인 화면에서만. 공유는 메인 결과창에서만 해서 하위 페이지에는 공유 링크 줄을 두지 않는다 */
  showShareLink?: boolean;
}

/** 패널 안 모든 줄의 높이. 두 칸 버튼 줄과 메뉴 줄 사이가 같아 보이게 하나로 맞춘다 */
const ROW_HEIGHT = "h-10 px-2";

/** 이름과 두 칸 고르기를 한 줄에. 아이콘·글씨·여백은 아래 메뉴 줄과 같게. 칸 폭은 글자 길이와 상관없이 같게 해 줄마다 버튼 시작이 맞는다 */
function ChoiceRow<T extends string>({
  icon: Icon,
  label,
  value,
  options,
  onChange,
  isExcel,
}: {
  icon: LucideIcon;
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  isExcel: boolean;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 ${ROW_HEIGHT} ${isExcel ? "text-[#217346]" : "text-gray-600 dark:text-zinc-300"}`}>
      <div className="flex items-center gap-2">
        <Icon size={16} />
        <span className={`text-sm whitespace-nowrap ${isExcel ? "font-bold" : "font-semibold"}`}>{label}</span>
      </div>
      <RadioGroupPrimitive.Root
        value={value}
        onValueChange={(v) => onChange(v as T)}
        aria-label={label}
        className={`flex p-0.5 ${isExcel ? "border border-gray-300 bg-[#f3f2f1] rounded-sm" : "bg-gray-100 dark:bg-zinc-800 rounded-lg"}`}
      >
        {options.map((option) => (
          <RadioGroupPrimitive.Item
            key={option.value}
            value={option.value}
            className={`w-11 py-0.5 text-sm text-center whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 ${isExcel
              ? "rounded-sm focus-visible:ring-[#217346] data-[state=checked]:bg-white data-[state=checked]:text-[#217346] data-[state=checked]:font-bold data-[state=checked]:shadow-sm data-[state=unchecked]:text-gray-600 data-[state=unchecked]:hover:bg-[#e1dfdd]"
              : "rounded-md focus-visible:ring-blue-600 data-[state=checked]:bg-white dark:data-[state=checked]:bg-zinc-900 data-[state=checked]:text-blue-600 dark:data-[state=checked]:text-blue-400 data-[state=checked]:font-semibold data-[state=checked]:shadow-sm data-[state=unchecked]:text-gray-500 dark:data-[state=unchecked]:text-zinc-300 data-[state=unchecked]:hover:text-gray-700 dark:data-[state=unchecked]:hover:text-zinc-200"
              }`}
          >
            {option.label}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>
    </div>
  );
}

/** 공유 텍스트에 링크 넣기/빼기. 지금 화면에 보이는 변화가 없어 골라도 패널을 닫지 않고 고른 값 강조로 알린다 */
function ShareLinkRow({ isExcel }: { isExcel: boolean }) {
  // 패널을 열 때마다 새로 그려지므로 저장값을 그때 읽는다
  const [choice, setChoice] = useState<ShareLinkChoice>(() => (readIncludeLink() ? "include" : "exclude"));
  return (
    <ChoiceRow
      icon={Link2}
      label="공유 링크"
      value={choice}
      options={SHARE_LINK_OPTIONS}
      onChange={(v) => {
        setChoice(v);
        writeIncludeLink(v === "include");
      }}
      isExcel={isExcel}
    />
  );
}

export function SettingsButton({ theme, variant, onThemeChange, progressView, tooltip, showShareLink = false }: SettingsButtonProps) {
  const [open, setOpen] = useState(false);
  const [showSurvey, setShowSurvey] = useState(false);
  const isExcel = variant === "excel";
  // 설정 버튼을 누르면 설정 안내 말풍선도 끝난다
  const toggleOpen = () => {
    setOpen((v) => !v);
    if (tooltip?.show) tooltip.onDismiss();
  };
  const rowClass = `w-full flex items-center gap-2 ${ROW_HEIGHT} rounded-md transition-colors hover:bg-gray-50 dark:hover:bg-zinc-800/50 ${isExcel ? "text-[#217346]" : "text-gray-600 dark:text-zinc-300"}`;
  const rowLabelClass = `text-sm ${isExcel ? "font-bold" : "font-semibold"}`;
  const { user, displayName, isLoading, signOut } = useAuthUser();
  // 닉네임 첫 글자. 닉네임 버튼 동그라미에 들어간다. 로그인했는데 닉네임 조회가 실패했으면 ?
  const hasChoiceRows = Boolean(onThemeChange || progressView || showShareLink);
  const initial = displayName ? Array.from(displayName)[0]?.toUpperCase() ?? "" : "?";

  return (
    <div className="relative inline-block">
      {/* 로그인하면 닉네임 첫 글자 동그라미가 설정 메뉴를 겸한다. ⚙와 같은 크기라 로그인 확인 전 자리를 미리 잡을 수 있다.
          excel도 실제 엑셀처럼 오른쪽 위 첫 글자 동그라미. 녹색 헤더 위라 흰 바탕.
          excel 화면은 모든 모서리를 각지게 덮어쓰므로(.excel-theme *) !로 동그라미를 지킨다 */}
      {/* 로그인 확인 전: 로그인 쿠키가 없으면 ⚙를 바로 보이고, 있으면 닉네임 동그라미 자리만 비워 둔다 (globals.css) */}
      {isLoading && <div className="member-only w-8 h-8" aria-hidden="true" />}
      {user ? (
        <button
          id="settings-toggle-btn"
          onClick={toggleOpen}
          aria-label={displayName ? `${displayName} 메뉴` : "계정 메뉴"}
          aria-expanded={open}
          title={displayName ?? undefined}
          className={`w-8 h-8 flex items-center justify-center text-sm font-bold rounded-full transition-colors ${isExcel
            ? "!rounded-full bg-white text-[#217346] hover:bg-[#e1dfdd]"
            : "bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
            }`}
        >
          {initial}
        </button>
      ) : (
        <button
          id="settings-toggle-btn"
          onClick={toggleOpen}
          aria-label="설정"
          className={`${isLoading ? "guest-only " : ""}flex items-center justify-center transition-all ${isExcel
            ? "w-8 h-8 border border-gray-300 bg-[#f3f2f1] text-[#217346] hover:bg-[#e1dfdd] rounded-sm"
            : "w-8 h-8 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full dark:text-zinc-400 dark:hover:text-blue-400 dark:hover:bg-blue-950"
            }`}
        >
          {open ? <X size={20} /> : <Settings size={20} />}
        </button>
      )}

      {/* 설정 패널 */}
      {open && (
        <div
          className={`absolute top-full right-0 mt-2 z-50 w-56 p-3 ${isExcel
            ? "bg-white border border-gray-300 shadow-xl rounded-sm"
            : "bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 rounded-xl shadow-2xl"
            }`}
        >
          {/* 로그인했을 때 맨 위에 닉네임, 같은 줄 오른쪽 끝에 테두리 있는 작은 로그아웃 버튼. 메뉴 줄처럼 생기지 않아 피드백 남기기 등과 헷갈려 잘못 누르지 않는다.
              회원 탈퇴 진입점도 이 계정 줄에 붙인다 */}
          {user && (
            <div className={`flex items-center justify-between gap-2 ${ROW_HEIGHT} pb-2 mb-2 box-content border-b ${isExcel ? "border-gray-200" : "border-gray-100 dark:border-zinc-800"}`}>
              <div className={`flex items-center gap-2 min-w-0 text-sm font-bold ${isExcel ? "text-[#217346]" : "text-gray-900 dark:text-zinc-200"}`}>
                <User size={16} className="shrink-0" />
                <span className="truncate">{displayName ? `${displayName}님` : "닉네임을 불러오지 못했어요"}</span>
              </div>
              <button
                onClick={signOut}
                className={`shrink-0 px-2 py-1 text-xs font-semibold border transition-colors ${isExcel ? "rounded-sm border-gray-300 bg-[#f3f2f1] text-gray-700 hover:bg-[#e1dfdd]" : "rounded-md border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}
              >
                로그아웃
              </button>
            </div>
          )}

          {/* 고르는 줄(두 칸 버튼)과 눌러서 옮겨 가는 메뉴 줄은 하는 일이 달라 선으로 나눈다. 하위 페이지에는 고르는 줄이 없다 */}
          {hasChoiceRows && (
            <div className={`pb-2 mb-2 border-b ${isExcel ? "border-gray-200" : "border-gray-100 dark:border-zinc-800"}`}>
              {onThemeChange && (
                <ChoiceRow
                  icon={Palette}
                  label="테마"
                  value={theme}
                  options={THEME_OPTIONS}
                  onChange={(v) => {
                    onThemeChange(v);
                    setOpen(false);
                  }}
                  isExcel={isExcel}
                />
              )}

              {progressView && (
                <ChoiceRow<ProgressView | ExcelProgressView>
                  icon={LayoutPanelTop}
                  label="보기 방식"
                  value={progressView.view}
                  options={VIEW_OPTIONS[isExcel ? "excel" : "classic"]}
                  onChange={(v) => {
                    progressView.onChange(v);
                    // 고르면 바로 게임 화면에서 바뀐 걸 보도록 닫는다
                    setOpen(false);
                  }}
                  isExcel={isExcel}
                />
              )}

              {showShareLink && <ShareLinkRow isExcel={isExcel} />}
            </div>
          )}

          <Link href="/notices" onClick={() => setOpen(false)} className={rowClass}>
            <Megaphone size={16} />
            <span className={rowLabelClass}>공지사항</span>
          </Link>
          <button
            onClick={() => {
              setShowSurvey(true);
              setOpen(false);
            }}
            className={rowClass}
          >
            <MessageSquare size={16} />
            <span className={rowLabelClass}>피드백 남기기</span>
          </button>

          {/* excel 모바일: 상태 표시줄에서 뺀 약관·문의 링크. 메뉴 줄이 아닌 작은 링크라 선으로 나눈다. 주소는 푸터와 같게 */}
          {isExcel && (
            <div className="sm:hidden mt-2 pt-2 border-t border-gray-100 flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-gray-500">
              <a href="#" className="hover:underline">이용약관</a>
              <a href="#" className="hover:underline">개인정보처리방침</a>
              <a href="mailto:teambh25@gmail.com" className="hover:underline">문의하기</a>
            </div>
          )}
        </div>
      )}

      {tooltip?.show && !open && (
        <SettingsTooltip variant={isExcel ? "excel" : "classic"} onDismiss={tooltip.onDismiss} />
      )}

      {/* 피드백 팝업 */}
      <Dialog open={showSurvey} onOpenChange={setShowSurvey}>
        <DialogContent
          className={`max-w-md ${isExcel ? "p-0 overflow-hidden" : "sm:rounded-xl"}`}
          aria-describedby={undefined}
        >
          {/* excel은 시트 첫 행이 제목 역할. 스크린리더용 이름만 둔다 */}
          {isExcel && <DialogTitle className="sr-only">피드백</DialogTitle>}
          {!isExcel && (
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MessageSquare className="text-blue-600 dark:text-blue-400" size={20} />
                피드백
              </DialogTitle>
            </DialogHeader>
          )}

          <div className={`w-full ${theme === "excel" ? "excel-theme py-8 bg-white" : "p-2"}`}>
            <div className={theme === "excel" ? "" : "bg-gray-50/50 dark:bg-zinc-800/50 p-6 rounded-lg border border-gray-100 dark:border-zinc-800"}>
              {theme === "excel" ? (
                <div className="border-y border-[#d4d4d4]">
                  <ExcelSurveyContent entry="settings" startRow={1} />
                </div>
              ) : (
                <ClassicSurveyForm entry="settings" />
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 패널 열렸을 때 바깥 클릭 닫기 */}
      {open && (
        <div
          className="fixed inset-0 z-40 cursor-default"
          onClick={() => setOpen(false)}
        />
      )}
    </div>
  );
}
