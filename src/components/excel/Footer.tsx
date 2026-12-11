"use client";
import React from "react";
import Link from "next/link";
import { ChevronRight, Github, Minus, Plus } from "lucide-react";
import { notifications } from "@/static/notifications";
import { useLastSeenNotice } from "@/hooks/useLastSeenNotice";
import { getBannerLabel, getLatestNotification } from "@/utils/notifications";

// 맨 아래 녹색 상태 표시줄. 약관·문의 링크는 640px 이상은 오른쪽, 모바일은 정보 칸 (docs/specs/excel-ui Dec-14, Dec-86)
// 원작 출처는 엑셀의 파일 이름 자리에 (Dec-24). 링크 주소는 classic 푸터와 같게 둔다
// 왼쪽 정보 칸(엑셀 READY 자리)은 우선순위대로 하나만: 새 공지 > 다음 퀴즈 안내 > 꼬맨틀 출처(모바일은 약관 링크) (Dec-28, Dec-79, Dec-86). 공지 읽음 처리는 /notices 방문 때
const Footer: React.FC = () => {
  const { unread } = useLastSeenNotice();
  const latest = unread ? getLatestNotification(notifications) : null;

  return (
    <footer className="w-full shrink-0 py-1.5 bg-[#217346] text-white border-t border-[#1a5a37] text-[11px] font-medium overflow-hidden">
      <div className="px-4 flex justify-between items-center h-6 gap-4">
        <div className="flex items-center h-full min-w-0">
          {latest ? (
            <Link
              href="/notices"
              className="flex items-center gap-1.5 px-2 h-full min-w-0 shrink bg-[#1a5a37] hover:bg-[#144a2d]"
            >
              <span className="shrink-0 font-bold">{getBannerLabel(latest.type)}</span>
              <span className="truncate">{latest.title}</span>
              <ChevronRight size={12} className="shrink-0" aria-hidden />
            </Link>
          ) : (
            <>
              {/* 정보 칸(엑셀 READY 자리): 새 공지 > 게임이 끝나면 다음 퀴즈 안내(게임 화면이 채움) > 꼬맨틀 출처, 모바일은 약관 링크 (Dec-79, Dec-86) */}
              <span id="excel-status-message" className="peer px-2 truncate empty:hidden" />
              <div className="hidden peer-empty:flex sm:peer-empty:hidden px-2 space-x-3 whitespace-nowrap">
                <Link href="/terms" className="hover:underline opacity-80 hover:opacity-100">이용약관</Link>
                <a href="#" className="hover:underline opacity-80 hover:opacity-100">개인정보처리방침</a>
                <a href="mailto:teambh25@gmail.com" className="hover:underline opacity-80 hover:opacity-100">문의하기</a>
              </div>
              <p className="hidden sm:peer-empty:block px-2 opacity-70 text-[10px] truncate">
                <a
                  href="https://github.com/teambh25/newmantle-fe"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="소스코드 (GitHub)"
                  title="소스코드 (GitHub)"
                  className="inline-flex align-middle hover:opacity-100"
                >
                  <Github size={12} aria-hidden="true" />
                </a>{" "}
                뉴맨틀은{" "}
                <a
                  href="https://semantle-ko.newsjel.ly/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:opacity-100"
                >
                  꼬맨틀
                </a>
                에서 영감을 받아 만들었어요.
              </p>
            </>
          )}
        </div>

        <div className="flex items-center h-full ml-auto">
          {/* 모바일의 약관 링크는 왼쪽 정보 칸에 (Dec-86) */}
          <div className="hidden sm:flex space-x-3 whitespace-nowrap">
            <Link href="/terms" className="hover:underline opacity-80 hover:opacity-100">이용약관</Link>
            <a href="#" className="hover:underline opacity-80 hover:opacity-100">개인정보처리방침</a>
            <a href="mailto:teambh25@gmail.com" className="hover:underline opacity-80 hover:opacity-100">문의하기</a>
          </div>
          {/* 엑셀 확대 슬라이더 모양. 비율과 손잡이 위치는 게임 화면이 최고 유사도로 채우고, 채우기 전에는 0%.
              누를 수 있어 보이지 않게 둔다. 모바일은 폭이 모자라 비율 글자만 (Dec-78, Dec-87, Dec-88, Dec-89) */}
          <div aria-hidden="true" className="flex items-center gap-1.5 ml-3 pl-3 border-l border-[#ffffff44] opacity-80 select-none">
            <Minus size={10} className="hidden sm:block" />
            <div
              id="excel-zoom-track"
              className="hidden sm:block relative w-20 h-px bg-white/70 empty:before:content-[''] empty:before:absolute empty:before:left-0 empty:before:top-1/2 empty:before:-translate-y-1/2 empty:before:w-[3px] empty:before:h-2.5 empty:before:bg-white"
            />
            <Plus size={10} className="hidden sm:block" />
            <span id="excel-zoom-value" className="ml-1 w-9 text-right tabular-nums empty:before:content-['0%']" />
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
