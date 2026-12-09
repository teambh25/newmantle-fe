"use client";
// 공유: 결과 텍스트 보내기, 예전 대결 링크로 들어왔을 때 안내. classic·excel이 같이 쓴다
import { useEffect } from "react";
import { useToast } from "@/components/ui/use-toast";
import * as Sentry from "@sentry/nextjs";
import { logEvent } from "@/utils/amplitude";
import { buildShareLink, buildShareText, type ShareGame } from "@/utils/shareText";
import type { GameData } from "@/hooks/useGameState";
import { useAuthUser } from "@/hooks/useAuthUser";
import { useStreak } from "@/hooks/useStreak";

/** Sentry 알림 제목만 보고 공유 실패인지 알아보게 이름과 메시지를 붙인다. 원래 오류는 cause로 남긴다 */
class ShareError extends Error {
  constructor(reason: string, cause: unknown) {
    super(`공유 실패: ${reason} (${String(cause)})`, { cause });
    this.name = "ShareError";
  }
}

/** 링크 포함 설정. "0"이면 끔, 없으면 켬. 설정창에서 바꾼다 */
const INCLUDE_LINK_KEY = "newmantle_share_include_link";
/** 예전 대결 링크의 파라미터. 게스트 id가 그대로 담겨 더 읽지 않는다 */
const LEGACY_PARAMS = ["shared_attempts", "game_date", "sharer_type", "sharer_id"];

/** 링크가 있으면 메신저가 미리보기 카드를 붙여 스파크라인이 묻혀서, 싫은 사람은 끌 수 있다. 공유할 때마다 읽어 다른 화면에서 바꾼 값도 반영한다 */
function readIncludeLink(): boolean {
  try {
    return localStorage.getItem(INCLUDE_LINK_KEY) !== "0";
  } catch {
    return true;
  }
}

interface ShareLinkOptions {
  gameDate: string;
  /** 공유 텍스트를 만들 내 게임 기록 */
  game: ShareGame & Pick<GameData, "gameCompleted">;
}

export function useShareLink({ gameDate, game }: ShareLinkOptions) {
  const { toast } = useToast();
  const { user } = useAuthUser();
  const streak = useStreak({ gameDate, userId: user?.id ?? null, game });

  // 예전 대결 링크로 들어오면 친구 기록을 조회하지 않고 주소만 정리한 뒤 알린다.
  useEffect(() => {
    if (typeof window === "undefined" || !gameDate) return;
    const params = new URLSearchParams(window.location.search);
    if (!LEGACY_PARAMS.some((key) => params.has(key))) return;
    // UTM은 남겨 예전 링크로 들어온 사람도 공유 유입으로 잡히게 한다
    LEGACY_PARAMS.forEach((key) => params.delete(key));
    const rest = params.toString();
    history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
    toast({ title: "공유 링크가 바뀌었어요", description: "이제 친구 기록 비교 없이 오늘의 게임이 열려요." });
  }, [gameDate, toast]);

  /** 공유 텍스트 하나를 터치 기기는 공유 시트로(없거나 실패하면 클립보드), PC는 클립보드로 */
  const share = async () => {
    const includeLink = readIncludeLink();
    const text = buildShareText({
      gameDate,
      game,
      streak,
      link: includeLink ? buildShareLink(window.location.origin) : null,
    });
    const props = { quiz_date: gameDate, link_included: includeLink };

    // PC 공유 창은 브라우저마다 불안정하고(Windows 웨일은 아무 반응 없이 끝남) 복사·붙여넣기가 익숙하다.
    // User-Agent가 아니라 입력 방식으로 나눠 아이패드(맥으로 보고됨)도 공유 시트로 간다
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    if (isTouchDevice && navigator.share) {
      try {
        await navigator.share({ text });
        logEvent("Result Shared", { ...props, method: "native_share" });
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
        logEvent("Result Shared", { ...props, method: "text_copy" });
      },
      (error: unknown) => {
        toast({ title: "결과 복사 실패", variant: "destructive" });
        // 오류는 Amplitude가 아니라 Sentry로
        Sentry.captureException(new ShareError("결과 복사 실패", error), { tags: { feature: "share", method: "text_copy" } });
      }
    );
  };

  return { share, streak };
}
