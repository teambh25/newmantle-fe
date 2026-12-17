"use client";
import Link from "next/link";
import { ChevronRight, X } from "lucide-react";
import { notifications, type Notification } from "@/static/notifications";
import { useLastSeenNotice } from "@/hooks/useLastSeenNotice";
import { getBannerLabel, getLatestNotification, isIncident } from "@/utils/notifications";

// 메인: 안 읽은 최신 공지를 페이지 맨 위 가로 띠(announcement bar)로 (docs/archive/ui/notices/plan.md 2)
// 테두리 박스는 입력창과 비슷해 보여서, 옅은 배경의 전체 폭 띠로 구분한다
// 평소엔 파란 띠 + 진한 라벨, 장애 공지만 빨간 띠 (docs/archive/ui/notices/plan.md 7)
// 다크에서 짙은 색(950)을 넓게 깔면 탁해져서, 밝은 색(500)을 옅게 깐다
const STYLES = {
  normal: {
    bar: "bg-blue-50 dark:bg-blue-500/10 border-blue-100 dark:border-blue-500/25",
    link: "text-gray-700 dark:text-zinc-250 hover:text-blue-700 dark:hover:text-blue-300",
    label: "text-gray-900 dark:text-zinc-250",
    divider: "bg-blue-200 dark:bg-blue-500/35",
    icon: "text-blue-400",
    close: "text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/15",
  },
  incident: {
    bar: "bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/25",
    link: "text-red-900 dark:text-zinc-250 hover:text-red-700 dark:hover:text-red-300",
    label: "text-red-700 dark:text-red-300",
    divider: "bg-red-200 dark:bg-red-500/35",
    icon: "text-red-400",
    close: "text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/15",
  },
};

// preview: 편집 페이지 미리보기. 읽음 여부와 상관없이 보이고, 닫아도 읽음으로 저장하지 않는다
export default function NoticeBanner({
  notices = notifications,
  preview = false,
}: { notices?: Notification[]; preview?: boolean }) {
  const seen = useLastSeenNotice(notices);
  const latest = getLatestNotification(notices);

  if (!(preview || seen.unread) || !latest) return null;

  const s = isIncident(latest.type) ? STYLES.incident : STYLES.normal;

  return (
    <div className={`w-full border-b ${s.bar}`}>
      <div className="max-w-2xl mx-auto flex items-center gap-1 pl-4 pr-2 sm:px-6 md:px-8">
        <Link
          href="/notices"
          className={`flex flex-1 min-w-0 items-center gap-2 py-2 text-sm ${s.link}`}
        >
          <span className={`shrink-0 text-xs font-bold ${s.label}`}>
            {getBannerLabel(latest.type)}
          </span>
          <span className={`shrink-0 w-px h-3 ${s.divider}`} aria-hidden />
          <span className="truncate">{latest.title}</span>
          <ChevronRight size={14} className={`shrink-0 ${s.icon}`} aria-hidden />
        </Link>
        <button
          type="button"
          onClick={preview ? undefined : seen.markSeen}
          aria-label="공지 닫기"
          className={`shrink-0 w-7 h-7 flex items-center justify-center rounded-full transition-colors ${s.close}`}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
