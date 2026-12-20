// 휴대폰에서 먼저 줄여 보낸다 (올리는 시간 줄이기). 못 줄이면 5MB 이하 원본을 그대로 보낸다.
// 서버가 다시 저장해 사진 정보(EXIF)를 지운다. 긴 변 1,568px (서버도 같은 크기로 다시 저장한다)
export const UPLOAD_SIDE = 1568;

export async function shrink(file: File, maxSide = UPLOAD_SIDE): Promise<Blob | null> {
  const canvas = await toCanvas(file, maxSide);
  if (canvas) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (blob) return blob;
  }
  return file.size <= 5 * 1024 * 1024 ? file : null;
}

// 방향을 바로잡고 긴 변을 maxSide 이하로 줄인 그림판 (영수증 글자 읽기에도 씀)
export async function toCanvas(file: File, maxSide: number): Promise<HTMLCanvasElement | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas;
  } catch {
    return null;
  }
}
