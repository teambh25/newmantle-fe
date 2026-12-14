import * as Sentry from "@sentry/nextjs";
import type { Metadata } from "next";
import AmplitudeInitializer from "@/components/AmplitudeInitializer";
import ReactQueryProvider from "@/components/providers/ReactQueryProvider";

import { Inter } from "next/font/google";
import "./globals.css";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui/toaster";
import DevTools from "./dev/DevTools";
import { DARK_MODE_SCRIPT } from "@/utils/darkMode";
import { AUTH_HINT_SCRIPT } from "@/utils/authHint";


const monoplexKR = localFont({
  src: [
    {
      path: "../../public/fonts/MonoplexKR/MonoplexKR-Thin.ttf",
      weight: "100",
      style: "normal",
    },
    {
      path: "../../public/fonts/MonoplexKR/MonoplexKR-ExtraLight.ttf",
      weight: "200",
      style: "normal",
    },
    {
      path: "../../public/fonts/MonoplexKR/MonoplexKR-Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../public/fonts/MonoplexKR/MonoplexKR-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/MonoplexKR/MonoplexKR-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/MonoplexKR/MonoplexKR-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../public/fonts/MonoplexKR/MonoplexKR-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-monoplex",
});

const pretendard = localFont({
  src: "../../public/fonts/PretendardVariable.woff2",
  display: "swap",
  weight: "45 920",
  variable: "--font-pretendard",
});

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL("https://www.newmantle.kr"),
    title: "뉴맨틀",
    description: "단어 맞히기 게임",
    openGraph: {
      title: "뉴맨틀 - 단어 맞히기 게임",
      description:
        "꼬맨틀을 개선한 새로운 단어 맞히기 게임, 뉴맨틀에 도전해보세요!",
      url: "https://newmantle.kr",
      siteName: "뉴맨틀",
      images: [
        {
          url: "/newmantle_opengraph.webp",
          width: 1200,
          height: 630,
          alt: "뉴맨틀 - 단어 맞히기 게임",
        },
      ],
      locale: "ko_KR",
      type: "website",
    },
    other: {
      ...Sentry.getTraceData(),
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // 첫 그림 전 스크립트가 dark 클래스·data-auth를 붙이므로 서버 HTML과 달라도 경고하지 않는다
    <html lang="kr" suppressHydrationWarning>
      <head>
        {/* 다크 사용자가 흰 화면을 먼저 보지 않게 첫 그림 전에 dark를 붙인다 (docs/specs/dark-mode Dec-10) */}
        <script dangerouslySetInnerHTML={{ __html: DARK_MODE_SCRIPT }} />
        {/* 로그인 확인 전 상단바 빈 자리를 로그인 상태에 맞춰 버튼이 옆으로 밀리지 않게 한다 */}
        <script dangerouslySetInnerHTML={{ __html: AUTH_HINT_SCRIPT }} />
        {/* interactive-widget: 안드로이드 크롬에서 키보드가 열리면 페이지 화면도 키보드 위까지 줄인다. 그래야 아래 시트·붙은 입력창이
            처음부터 보이는 자리에 있어, 브라우저가 화면을 밀어 올리고 JS가 뒤따라 맞추며 튀지 않는다. iOS는 이 값을 무시해 JS 보정이 맡는다 */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, interactive-widget=resizes-content"
        />
        <meta
          name="google-adsense-account"
          content="ca-pub-8556151022820405"
        >
        </meta>
      </head>
      <body className={`${monoplexKR.variable} ${pretendard.variable}`}>
        <ReactQueryProvider>
          <AmplitudeInitializer />
          {children}
          <Toaster />
          {/* 개발 서버에서만: DEV 표시·실패 주입 (docs/archive/ui/dev-page/plan.md) */}
          <DevTools />
        </ReactQueryProvider>
      </body>
    </html>
  );
}
