import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { colors } from "@/lib/design-tokens";

// Pretendard (OFL-1.1, app/fonts/Pretendard-LICENSE.txt). 한글을 포함한 가변 글꼴 하나만 쓴다
const pretendard = localFont({
  src: "./fonts/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

export const metadata: Metadata = {
  title: "울면출동",
  description: "이유식 준비·육아 기록 인계",
  // 아이폰 홈 화면에 추가했을 때 앱처럼 열리게 (S6)
  appleWebApp: { capable: true, title: "울면출동", statusBarStyle: "default" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: colors.cream,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${pretendard.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
