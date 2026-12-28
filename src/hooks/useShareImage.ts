"use client";
// 결과를 이미지로 공유: 터치 기기는 공유 시트, PC는 클립보드, 안 되면 파일로 저장
import { useToast } from "@/components/ui/use-toast";
import { logEvent } from "@/utils/amplitude";
import { reportShareError } from "@/utils/shareError";
import { renderShareImage, type ShareImageContent } from "@/utils/shareImage";

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // 바로 지우면 저장이 시작되기 전에 주소가 사라지는 브라우저가 있다
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function useShareImage(gameDate: string) {
  const { toast } = useToast();

  return async (content: ShareImageContent) => {
    const props = { quiz_date: gameDate, format: "image" };
    const fileName = `newmantle_${gameDate}.png`;
    const image = renderShareImage(content);

    if (window.matchMedia("(pointer: coarse)").matches && navigator.share) {
      try {
        const files = [new File([await image], fileName, { type: "image/png" })];
        if (navigator.canShare?.({ files })) {
          // 글을 같이 넘기면 이미지를 빼고 글만 보내는 앱이 있다
          await navigator.share({ files });
          logEvent("Result Shared", { ...props, method: "native_share" });
          return;
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // 사용자가 취소
      }
    }

    try {
      // 이미지를 기다린 뒤 복사하면 사파리가 누른 동작으로 보지 않아 막는다. 만드는 중인 이미지를 그대로 넘긴다
      await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
      toast({ title: "이미지가 복사되었습니다!", description: "대화창에 붙여넣어 공유해보세요." });
      logEvent("Result Shared", { ...props, method: "image_copy" });
      return;
    } catch {
      // 파일로 저장한다. 이미지를 만들지 못한 것이면 아래에서 다시 실패한다
    }

    try {
      saveFile(await image, fileName);
      toast({ title: "이미지를 저장했습니다!", description: "저장된 이미지를 친구들에게 공유해보세요." });
      logEvent("Result Shared", { ...props, method: "image_save" });
    } catch (error) {
      toast({ title: "이미지 공유 실패", variant: "destructive" });
      reportShareError("이미지 만들기 실패", error, "image");
    }
  };
}
