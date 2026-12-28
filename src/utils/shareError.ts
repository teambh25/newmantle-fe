import * as Sentry from "@sentry/nextjs";

/** Sentry 알림 제목만 보고 공유 실패인지 알아보게 이름과 메시지를 붙인다. 원래 오류는 cause로 남긴다 */
class ShareError extends Error {
  constructor(reason: string, cause: unknown) {
    super(`공유 실패: ${reason} (${String(cause)})`, { cause });
    this.name = "ShareError";
  }
}

export function reportShareError(reason: string, cause: unknown, method: string) {
  Sentry.captureException(new ShareError(reason, cause), { tags: { feature: "share", method } });
}
