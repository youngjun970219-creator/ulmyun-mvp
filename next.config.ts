import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 재료 사진(S10b): 휴대폰이 1,568px로 줄여 보내지만, 못 줄인 사진(최대 5MB)도 받는다 (기본 1MB)
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
  partialPrefetching: true,
  // 서비스 워커(S6): 항상 새 파일을 받고, 같은 사이트 스크립트만 쓴다 (Next PWA 가이드)
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
