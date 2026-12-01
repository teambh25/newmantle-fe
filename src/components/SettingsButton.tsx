"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Settings, X, Palette, LogOut, Megaphone, ChevronDown, User } from "lucide-react";
import { useAuthUser } from "@/hooks/useAuthUser";
import { UITheme } from "@/hooks/useUITheme";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import ClassicSurveyForm from "@/components/classic/SurveyForm";
import ExcelSurveyContent from "@/components/excel/SurveyForm";
import { MessageSquare } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const THEME_OPTIONS: { value: UITheme; label: string }[] = [
  { value: "classic", label: "기본" },
  { value: "excel", label: "엑셀" },
];

interface SettingsButtonProps {
  theme: UITheme;
  onThemeChange: (theme: UITheme) => void;
  variant?: "classic" | "excel";
}

export function SettingsButton({ theme, onThemeChange, variant }: SettingsButtonProps) {
  const [open, setOpen] = useState(false);
  const [showSurvey, setShowSurvey] = useState(false);
  const isExcel = variant === "excel";
  const { user, displayName, signOut } = useAuthUser();
  // 닉네임 첫 글자. 작은 화면에서 동그라미로 보인다
  const initial = displayName ? Array.from(displayName)[0]?.toUpperCase() ?? "" : "";

  return (
    <div className="relative inline-block">
      {/* 로그인하면 닉네임 버튼이 설정 메뉴를 겸한다. 넓은 화면은 닉네임, 작은 화면은 첫 글자 동그라미 (docs/specs/dark-mode Dec-16) */}
      {user ? (
        <button
          id="settings-toggle-btn"
          onClick={() => setOpen((v) => !v)}
          aria-label={`${displayName} 메뉴`}
          aria-expanded={open}
          title={displayName ?? undefined}
          className="flex items-center"
        >
          <span
            className={`sm:hidden w-8 h-8 flex items-center justify-center text-sm font-bold ${isExcel
              ? "border border-gray-300 bg-[#f3f2f1] text-[#217346] rounded-sm"
              : "bg-blue-600 text-white rounded-full dark:bg-blue-500"
              }`}
          >
            {initial}
          </span>
          <span
            className={`hidden sm:flex items-center gap-1 h-8 pl-3 pr-2 text-sm font-medium whitespace-nowrap transition-colors ${isExcel
              ? "border border-gray-300 bg-[#f3f2f1] text-[#217346] hover:bg-[#e1dfdd] rounded-sm"
              : "border border-gray-200 text-gray-700 hover:bg-gray-50 rounded-full dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-800"
              }`}
          >
            <span className="truncate max-w-[7rem]">{displayName}</span>
            <ChevronDown size={14} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
          </span>
        </button>
      ) : (
        <button
          id="settings-toggle-btn"
          onClick={() => setOpen((v) => !v)}
          aria-label="설정"
          className={`flex items-center justify-center transition-all ${isExcel
            ? "w-8 h-8 border border-gray-300 bg-[#f3f2f1] text-[#217346] hover:bg-[#e1dfdd] rounded-sm"
            : "w-8 h-8 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full dark:text-gray-400 dark:hover:text-blue-400 dark:hover:bg-blue-950"
            }`}
        >
          {open ? <X size={20} /> : <Settings size={20} />}
        </button>
      )}

      {/* 설정 패널 */}
      {open && (
        <div
          className={`absolute top-full right-0 mt-2 z-50 w-64 p-4 ${isExcel
            ? "bg-white border border-gray-300 shadow-xl rounded-sm"
            : "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-2xl"
            }`}
        >
          {/* 로그인했을 때 맨 위에 닉네임 (Dec-16) */}
          {user && (
            <div className={`flex items-center gap-2 p-2 mb-1 text-sm font-bold ${isExcel ? "text-[#217346]" : "text-gray-900 dark:text-gray-50"}`}>
              <User size={16} className="shrink-0" />
              <span className="truncate">{displayName}님</span>
            </div>
          )}

          {/* UI 테마: 이름과 두 칸 버튼을 한 줄에. 아이콘·글씨·여백은 아래 메뉴 줄과 같게 */}
          <div className={`flex items-center justify-between gap-3 p-2 ${isExcel ? "text-[#217346]" : "text-gray-600 dark:text-gray-300"}`}>
            <div className="flex items-center gap-2">
              <Palette size={16} />
              <span className={`text-sm whitespace-nowrap ${isExcel ? "font-bold" : "font-semibold"}`}>
                UI 테마
              </span>
            </div>
            <RadioGroupPrimitive.Root
              value={theme}
              onValueChange={(v) => {
                onThemeChange(v as UITheme);
                setOpen(false);
              }}
              aria-label="UI 테마"
              className={`flex p-0.5 ${isExcel ? "border border-gray-300 bg-[#f3f2f1] rounded-sm" : "bg-gray-100 dark:bg-gray-800 rounded-lg"}`}
            >
              {THEME_OPTIONS.map(({ value, label }) => (
                <RadioGroupPrimitive.Item
                  key={value}
                  value={value}
                  className={`px-3 py-1 text-sm transition-colors focus:outline-none focus-visible:ring-2 ${isExcel
                    ? "rounded-sm focus-visible:ring-[#217346] data-[state=checked]:bg-white data-[state=checked]:text-[#217346] data-[state=checked]:font-bold data-[state=checked]:shadow-sm data-[state=unchecked]:text-gray-600 data-[state=unchecked]:hover:bg-[#e1dfdd]"
                    : "rounded-md focus-visible:ring-blue-600 data-[state=checked]:bg-white dark:data-[state=checked]:bg-gray-900 data-[state=checked]:text-blue-600 dark:data-[state=checked]:text-blue-400 data-[state=checked]:font-semibold data-[state=checked]:shadow-sm data-[state=unchecked]:text-gray-500 dark:data-[state=unchecked]:text-gray-300 data-[state=unchecked]:hover:text-gray-700 dark:data-[state=unchecked]:hover:text-gray-200"
                    }`}
                >
                  {label}
                </RadioGroupPrimitive.Item>
              ))}
            </RadioGroupPrimitive.Root>
          </div>

          <div>
            <button
              onClick={() => {
                setShowSurvey(true);
                setOpen(false);
              }}
              className={`w-full flex items-center gap-2 p-2 rounded-md transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50 ${isExcel ? "text-[#217346]" : "text-gray-600 dark:text-gray-300"
                }`}
            >
              <MessageSquare size={16} />
              <span className={`text-sm ${isExcel ? "font-bold" : "font-semibold"}`}>
                피드백 남기기
              </span>
            </button>
            {/* 공지사항 진입점. 헤더 아이콘은 폭이 넘쳐 설정 메뉴에 둔다 (docs/tasks/ui/notices/plan.md 4) */}
            <Link
              href="/notices"
              onClick={() => setOpen(false)}
              className={`w-full flex items-center gap-2 p-2 rounded-md transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50 ${isExcel ? "text-[#217346]" : "text-gray-600 dark:text-gray-300"
                }`}
            >
              <Megaphone size={16} />
              <span className={`text-sm ${isExcel ? "font-bold" : "font-semibold"}`}>
                공지사항
              </span>
            </Link>
          </div>

          {/* excel 모바일: 상태 표시줄에서 뺀 약관·문의 링크. 주소는 푸터와 같게 (docs/specs/excel-ui Dec-82) */}
          {isExcel && (
            <div className="sm:hidden mt-2 pt-2 border-t border-gray-100 flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-gray-500">
              <a href="#" className="hover:underline">이용약관</a>
              <a href="#" className="hover:underline">개인정보처리방침</a>
              <a href="mailto:teambh25@gmail.com" className="hover:underline">문의하기</a>
            </div>
          )}

          {/* 계정: 로그인했을 때만. 회원 탈퇴 진입점도 여기에 붙인다 (docs/tasks/ui/header/plan.md 1) */}
          {user && (
            <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
              <button
                onClick={signOut}
                className={`w-full flex items-center gap-2 p-2 rounded-md transition-colors hover:bg-gray-50 dark:hover:bg-gray-800/50 ${isExcel ? "text-[#217346]" : "text-gray-600 dark:text-gray-300"
                  }`}
              >
                <LogOut size={16} />
                <span className={`text-sm ${isExcel ? "font-bold" : "font-semibold"}`}>
                  로그아웃
                </span>
              </button>
            </div>
          )}
        </div>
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
            <div className={theme === "excel" ? "" : "bg-gray-50/50 dark:bg-gray-800/50 p-6 rounded-lg border border-gray-100 dark:border-gray-800"}>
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
