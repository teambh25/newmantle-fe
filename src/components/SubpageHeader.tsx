"use client";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { SubpageHeaderActions } from "@/components/HeaderActions";

interface SubpageHeaderProps {
  title: string;
  /** 제목 앞 아이콘. 작은 화면에서는 숨긴다 */
  icon?: React.ReactNode;
  current?: "rule" | "stats";
}

/**
 * 하위 페이지(통계·규칙·공지·약관) 머리: 왼쪽은 ‹ + 제목, 오른쪽은 공통 상단바.
 * ‹는 이전 페이지가 아니라 메인으로 간다. 375px에서 한 줄에 들어가게 제목을 줄인다 (docs/specs/dark-mode Dec-12, Dec-14)
 * 열릴 때 위에서 내려온다. 본문은 SubpageContent로 아래에서 올라온다 (Dec-28)
 */
export default function SubpageHeader({ title, icon, current }: SubpageHeaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-2xl flex flex-row items-center justify-between gap-2 mb-8 mt-2 sm:mt-0"
    >
      <div className="flex items-center gap-1 sm:gap-2 min-w-0">
        <Link
          href="/"
          aria-label="메인으로"
          className="-ml-2 w-10 h-10 shrink-0 flex items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-blue-600 transition-colors dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-blue-400"
        >
          <ChevronLeft className="w-6 h-6" />
        </Link>
        {icon && <span className="hidden sm:block text-blue-600 dark:text-blue-400">{icon}</span>}
        <h1 className="text-lg sm:text-2xl font-bold text-blue-600 dark:text-blue-400 leading-none whitespace-nowrap">
          {title}
        </h1>
      </div>
      <SubpageHeaderActions current={current} />
    </motion.div>
  );
}
