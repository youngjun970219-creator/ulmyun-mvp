import type { MetadataRoute } from "next";
import { colors } from "@/lib/design-tokens";

// 웹 앱 정보 (S6). 홈 화면에 추가하면 앱처럼 열리고, 아이폰은 이렇게 연 뒤에만 알림을 받는다
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "울면출동",
    short_name: "울면출동",
    description: "이유식 준비·육아 기록 인계",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: colors.cream,
    theme_color: colors.cream,
    lang: "ko",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
