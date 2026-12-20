import { todayInKorea } from "@/lib/korea-date";
import { shiftDay } from "@/lib/daily-letter";
import { sendIngredientExpiryPush } from "@/lib/ingredient-expiry-push";

// 재료 기한 알림 (S9e). Vercel Cron이 매일 아침 한 번 부른다(vercel.json, 한국 9시대)
// - Authorization: Bearer {CRON_SECRET}가 맞아야 한다. 로그인 확인(proxy.ts)은 건너뛰고 여기서 막는다
// - 기본: 기한이 내일(한국 날짜)인 재료. due는 시험용(비밀 값이 맞아야 하므로 밖에서는 부를 수 없다)
// - 밤 조용한 시간(S57)은 아직 없어서 기다리지 않는다. S57을 만들 때 여기서 거른다
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }

  const raw = new URL(request.url).searchParams.get("due");
  const dueDay = raw && DAY_RE.test(raw) ? raw : shiftDay(todayInKorea(), 1);
  return Response.json(await sendIngredientExpiryPush(dueDay));
}
