"use client";
import { useEffect } from "react";
import { logEvent } from "@/utils/amplitude";
import { shouldLogPageVisit, NOTICES_VISIT_LOGGED_KEY } from "@/utils/analytics";
import { getKSTDateString } from "@/utils/date";

// 공지사항 방문은 하루(KST 날짜) 1회만 보낸다
export default function NoticesVisitLogger() {
  useEffect(() => {
    const today = getKSTDateString();
    if (!shouldLogPageVisit(today, () => localStorage.getItem(NOTICES_VISIT_LOGGED_KEY))) return;
    logEvent("Notices Page Visited");
    try {
      localStorage.setItem(NOTICES_VISIT_LOGGED_KEY, today);
    } catch {
      // 저장하지 못하면 다음 방문에 다시 보낸다
    }
  }, []);
  return null;
}
