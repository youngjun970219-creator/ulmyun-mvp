import "server-only";
import sharp from "sharp";
import { z } from "zod";

// 재료 사진 인식 (S10b, 12/19 사용자 결정 decisions Q18)
// - Gemini API 무료 등급. 모델 이름은 여기 한 곳에만 둔다 (정확도 시험 뒤 확정)
// - 보내는 것: 다시 저장한 사진 + 아래 정해진 지시문뿐. 아이 이름 · 집 정보는 보내지 않는다
// - 열쇠 GEMINI_API_KEY는 서버 환경변수에만 (.env.local, Vercel)
export const PHOTO_MODEL = "gemini-3.5-flash-lite";

// 긴 변 1,568px (Q18)
const MAX_SIDE = 1568;

// 사진을 다시 저장한다: 방향만 바로잡고 줄인 뒤 JPEG로. sharp는 따로 켜지 않으면 사진 정보(EXIF · 위치)를 모두 버린다
export async function reencodePhoto(input: ArrayBuffer): Promise<Buffer> {
  return sharp(Buffer.from(input), { limitInputPixels: 60_000_000 })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
}

const PROMPT = `이 사진은 집에서 장을 본 뒤 찍은 식재료 사진입니다.
사진에 보이는 먹는 재료(채소 · 과일 · 고기 · 생선 · 두부 · 달걀 · 곡물 · 유제품 등)만 찾아 주세요.
사람, 영수증, 종이, 글자, 그릇, 조리도구는 무시하세요.
같은 재료는 한 줄로 합치고 보이는 개수를 세 주세요.
이름은 한국어로 짧게 쓰세요 (예: 애호박, 당근, 소고기).
단위는 개, g, 팩, 봉, 묶음, 모 중에서 가장 알맞은 것 하나를 고르세요.
확실하지 않으면 sure를 false로 하세요. 재료가 없으면 items를 빈 배열로 두세요.
아래 JSON만 답하세요. 다른 글은 쓰지 마세요.
{"items":[{"name":"애호박","quantity":1,"unit":"개","sure":true}]}`;

const resultSchema = z.object({
  items: z
    .array(
      z.object({
        name: z.string(),
        quantity: z.coerce.number().optional(),
        unit: z.string().optional(),
        sure: z.boolean().optional(),
      }),
    )
    .max(60),
});

export type PhotoItem = { name: string; quantity: number; unit: string };

export type ReadResult =
  | { status: "ok"; items: PhotoItem[] }
  | { status: "limit" } // 무료 등급 한도 (429)
  | { status: "error" };

export async function readIngredientPhoto(jpeg: Buffer): Promise<ReadResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { status: "error" };

  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${PHOTO_MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { inline_data: { mime_type: "image/jpeg", data: jpeg.toString("base64") } },
                { text: PROMPT },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(45_000),
      },
    );
  } catch {
    return { status: "error" };
  }

  if (res.status === 429) return { status: "limit" };
  if (!res.ok) return { status: "error" };

  try {
    const body = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = (body.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim()
      .replace(/^```(?:json)?\s*|\s*```$/g, "");
    const parsed = resultSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return { status: "error" };

    // 확실한 것 먼저. 이름 · 단위 길이는 DB 함수가 한 번 더 자른다
    const items = [...parsed.data.items]
      .sort((a, b) => Number(b.sure !== false) - Number(a.sure !== false))
      .map((i) => ({
        name: i.name.trim().slice(0, 30),
        quantity:
          Number.isFinite(i.quantity) && (i.quantity ?? 0) > 0
            ? Math.min(Math.round((i.quantity as number) * 100) / 100, 99999)
            : 1,
        unit: (i.unit ?? "").trim().slice(0, 10) || "개",
      }))
      .filter((i) => i.name.length > 0)
      .slice(0, 20);
    return { status: "ok", items };
  } catch {
    return { status: "error" };
  }
}
