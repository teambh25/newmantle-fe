"use client";
import Link from "next/link";
import { CircleAlert, Info, X } from "lucide-react";
import { notifications, type Notification } from "@/static/notifications";
import { useLastSeenNotice } from "@/hooks/useLastSeenNotice";
import { getBannerLabel, getLatestNotification, isIncident } from "@/utils/notifications";

// 안 읽은 최신 공지를 리본 아래 엑셀 메시지 표시줄(보안 경고 띠) 모양으로. 장애 공지만 빨간 띠 (docs/specs/excel-ui Dec-90)
// 띠 전체가 /notices 링크이고, 엑셀의 [콘텐츠 사용] 자리 버튼은 링크 안의 모양일 뿐이다 (링크 안에 버튼을 두지 않으려고)
const STYLES = {
  normal: { bar: "bg-[#fff4ce] border-[#f0dc9b]", icon: Info, iconColor: "text-[#797673]" },
  incident: { bar: "bg-[#fde7e9] border-[#f1bbbc]", icon: CircleAlert, iconColor: "text-[#a80000]" },
};

// preview: 편집 페이지 미리보기. 읽음 여부와 상관없이 보이고, 닫아도 읽음으로 저장하지 않는다
export default function NoticeBar({
  notices = notifications,
  preview = false,
}: { notices?: Notification[]; preview?: boolean }) {
  const seen = useLastSeenNotice(notices);
  const latest = getLatestNotification(notices);

  if (!(preview || seen.unread) || !latest) return null;

  const s = isIncident(latest.type) ? STYLES.incident : STYLES.normal;
  const Icon = s.icon;

  return (
    <div className={`w-full shrink-0 border-b text-[13px] text-[#323130] ${s.bar}`}>
      <div className="flex items-center gap-1 h-8 pl-3 pr-1">
        <Link href="/notices" className="group flex flex-1 min-w-0 items-center gap-2 h-full">
          <Icon size={14} className={`shrink-0 ${s.iconColor}`} aria-hidden="true" />
          <span className="shrink-0 font-bold">{getBannerLabel(latest.type)}</span>
          <span className="truncate">{latest.title}</span>
          <span className="shrink-0 ml-1 px-2 py-px bg-white border border-[#8a8886] text-xs group-hover:bg-[#f3f2f1]">
            자세히 보기
          </span>
        </Link>
        <button
          type="button"
          onClick={preview ? undefined : seen.markSeen}
          aria-label="공지 닫기"
          className="shrink-0 w-7 h-7 flex items-center justify-center text-[#605e5c] hover:bg-black/5"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
