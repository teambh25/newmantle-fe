import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface ShareImagePreviewProps {
  /** 이미지 data URL. null이면 닫힘 */
  src: string | null;
  onClose: () => void;
}

/** 공유 시트가 없는 휴대폰 브라우저(카카오톡 인앱 등)에서 이미지를 직접 저장하게 띄우는 창 */
export function ShareImagePreview({ src, onClose }: ShareImagePreviewProps) {
  return (
    <Dialog open={src !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] max-w-sm flex-col gap-3">
        <DialogTitle className="text-center text-base">이미지를 길게 눌러 주세요</DialogTitle>
        <DialogDescription className="text-center">저장하거나 바로 공유할 수 있어요.</DialogDescription>
        {/* 길게 누를 때 뜨는 메뉴가 필요해 최적화 없는 기본 img를 쓴다 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt="공유 이미지" className="mx-auto min-h-0 max-w-full rounded border border-gray-200 object-contain" />}
      </DialogContent>
    </Dialog>
  );
}
