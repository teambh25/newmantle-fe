"use client";
// 공유: 결과 텍스트(흐름 + 일반 링크) 보내기, 기존 대결 링크로 들어왔을 때 읽기 (docs/specs/share/)
// 기존 링크 읽기는 Phase 2에서 공개 id 대결로 교체한다 (Dec-29)
// classic·excel이 같이 쓴다 (docs/specs/excel-ui Dec-2)
import { useEffect, useState } from "react";
import { useToast } from "@/components/ui/use-toast";
import * as Sentry from "@sentry/nextjs";
import { logEvent } from "@/utils/amplitude";
import { fetchSharerStats } from "@/utils/api";
import { buildShareLink, buildShareText, summarizeShare, type ShareGame } from "@/utils/shareText";

/** Sentry 알림 제목만 보고 공유 실패인지 알아보게 이름과 메시지를 붙인다. 원래 오류는 cause로 남긴다 (docs/specs/dev-mode Dec-11) */
class ShareError extends Error {
  constructor(reason: string, cause: unknown) {
    super(`공유 실패: ${reason} (${String(cause)})`, { cause });
    this.name = "ShareError";
  }
}

interface ShareLinkOptions {
  gameDate: string;
  /** 공유 텍스트를 만들 내 게임 기록 */
  game: ShareGame;
}

export function useShareLink({ gameDate, game }: ShareLinkOptions) {
  const [sharedAttempts, setSharedAttempts] = useState<number | null>(null);
  const [sharerHintCount, setSharerHintCount] = useState<number | null>(null);
  const [isLoadingSharerStats, setIsLoadingSharerStats] = useState(false);
  const { toast } = useToast();

  // 게임 날짜가 정해진 뒤 URL 쿼리를 한 번 읽는다
  useEffect(() => {
    if (typeof window === "undefined" || !gameDate) return;
    const params = new URLSearchParams(window.location.search);
    const sharedDate = params.get("game_date");

    // 공유된 링크의 날짜가 현재 게임 날짜와 다르면 무시
    if (sharedDate && sharedDate !== gameDate) return;

    const shared = params.get("shared_attempts");
    if (shared && !isNaN(parseInt(shared))) {
      setSharedAttempts(parseInt(shared));
    }

    const sharerType = params.get("sharer_type") as "guest" | "user" | null;
    const sharerId = params.get("sharer_id");
    const fetchDate = sharedDate ?? gameDate;
    if (sharerType && sharerId && fetchDate) {
      setIsLoadingSharerStats(true);
      fetchSharerStats(sharerType, sharerId, fetchDate)
        .then((stats) => setSharerHintCount(stats.hint_count))
        .catch(() => {})
        .finally(() => setIsLoadingSharerStats(false));
    }

    // 파라미터를 읽은 후 URL을 클린하게 정리
    if (params.has("shared_attempts") || params.has("sharer_id")) {
      history.replaceState(null, "", window.location.pathname);
    }
  }, [gameDate]);

  /** 공유 텍스트 하나를 공유 시트로, 없거나 실패하면 클립보드로 (Dec-18) */
  const share = async () => {
    const text = buildShareText({
      gameDate,
      summary: summarizeShare(game),
      link: buildShareLink(window.location.origin),
    });

    if (navigator.share) {
      try {
        await navigator.share({ text });
        logEvent("Result Shared", { quiz_date: gameDate, method: "native_share" });
        return; // 네이티브 공유는 토스트 없음
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // 사용자가 취소
        // 그 밖의 실패는 클립보드로
      }
    }

    navigator.clipboard.writeText(text).then(
      () => {
        toast({
          title: "결과가 복사되었습니다!",
          description: "친구들에게 공유해보세요.",
        });
        logEvent("Result Shared", { quiz_date: gameDate, method: "text_copy" });
      },
      (error: unknown) => {
        toast({ title: "결과 복사 실패", variant: "destructive" });
        // 오류는 Amplitude가 아니라 Sentry로 (docs/specs/amplitude-migration Dec-17)
        Sentry.captureException(new ShareError("결과 복사 실패", error), { tags: { feature: "share", method: "text_copy" } });
      }
    );
  };

  return { sharedAttempts, sharerHintCount, isLoadingSharerStats, share };
}
