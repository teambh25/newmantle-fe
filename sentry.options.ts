// 브라우저·서버·edge 세 초기화 파일이 함께 쓰는 Sentry 옵션 (docs/specs/dev-mode Dec-7)
// 초기화는 실행 환경마다 따로 해야 해서 파일은 셋으로 남고, 옵션만 여기에 모은다
// https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/

export const sentryInitOptions = {
  // 다른 서비스 주소·키와 함께 .env에서 관리한다 (Dec-12). 값이 없으면 Sentry는 아무것도 보내지 않는다
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // 운영 빌드에서만 보낸다. 개발 서버(npm run dev)의 오류가 운영 Sentry에 섞이지 않게 (Dec-8)
  enabled: process.env.NODE_ENV === "production",

  // Enable sending user PII (Personally Identifiable Information)
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/#sendDefaultPii
  sendDefaultPii: true,
};
