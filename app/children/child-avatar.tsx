import { Baby } from "lucide-react";

// 아이 얼굴 동그라미: 사진이 있으면 사진(S36), 없으면 기본 얼굴
export function ChildAvatar({ size, photoUrl }: { size: number; photoUrl?: string | null }) {
  if (photoUrl) {
    return (
      // 같은 집 구성원만 받는 비공개 주소라서 next/image(서버가 대신 받아 옴) 대신 img를 쓴다
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoUrl}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full bg-soft object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-coral-soft text-coral-dark"
    >
      <Baby size={Math.round(size * 0.58)} strokeWidth={2} />
    </span>
  );
}
