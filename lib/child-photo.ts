// 아이 사진 (S36). 비공개 저장소 child-photos에 있고, 앱 주소 /children/{id}/photo로만 보여 준다.
// 그 주소는 열 때마다 로그인과 같은 집인지를 확인한다(app/children/[id]/photo/route.ts).
export const CHILD_PHOTO_BUCKET = "child-photos";
export const CHILD_PHOTO_SIZE = 512; // 한 변 픽셀 [가정]
export const CHILD_PHOTO_MAX_BYTES = 1024 * 1024; // 저장소 제한과 같다

// 화면에서 쓰는 사진 주소. 사진을 바꾸면 경로가 바뀌므로 v 값도 바뀌어 새 사진을 받는다
export function childPhotoUrl(child: { id: string; photo_path: string | null }) {
  if (!child.photo_path) return null;
  const version = child.photo_path.split("/").pop()?.replace(/\.jpg$/, "") ?? "";
  return `/children/${child.id}/photo?v=${version}`;
}
