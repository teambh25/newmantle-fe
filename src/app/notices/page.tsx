import type { Metadata } from "next";
import Link from "next/link";
import SubpageHeader from "@/components/SubpageHeader";
import SubpageContent from "@/components/SubpageContent";
import NotificationFeed from "@/components/classic/NotificationFeed";
import MarkNoticesSeen from "@/components/classic/MarkNoticesSeen";
import NoticesVisitLogger from "@/components/classic/NoticesVisitLogger";

// 공지사항 전체 목록. 테마와 상관없이 classic UI (docs/archive/ui/notices/plan.md 1)

export const metadata: Metadata = {
  title: "공지사항 - 뉴맨틀",
  description: "뉴맨틀 업데이트와 공지를 안내합니다.",
};

export default function NoticesPage() {
  return (
    <div className="flex flex-col min-h-screen font-sans bg-background text-foreground">
      <MarkNoticesSeen />
      <NoticesVisitLogger />
      <main className="flex-grow flex flex-col items-center justify-start p-4 sm:p-6 md:p-8">
        <SubpageHeader title="공지사항" />

        <SubpageContent className="w-full max-w-2xl flex flex-col items-center">
          <div className="w-full max-w-2xl pb-16">
            <NotificationFeed />
          </div>

          <Link href="/" className="text-sm text-gray-500 dark:text-zinc-400 hover:text-brand hover:underline">
            게임하러 가기
          </Link>
        </SubpageContent>
      </main>
    </div>
  );
}
