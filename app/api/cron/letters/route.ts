import { submitLetters, collectLetters } from "@/lib/letter-batch";
import { todayInKorea } from "@/lib/korea-date";
import { shiftDay } from "@/lib/daily-letter";

// 밤 편지 Batch (S30, decisions.md Q51)
// - Vercel Cron이 부른다(vercel.json). Authorization: Bearer {CRON_SECRET}가 맞아야 한다
// - step=submit: 날짜(기본 어제, 한국 시간)의 편지를 Batch로 보낸다 / step=collect: 끝난 Batch 결과를 받는다
// - date · household는 시험용(지난 날짜 다시 만들기). 비밀 값이 맞아야 하므로 밖에서는 부를 수 없다
// 로그인 확인(proxy.ts)은 건너뛰고, 여기서 비밀 값으로 막는다
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }

  const url = new URL(request.url);
  const step = url.searchParams.get("step") ?? "submit";
  const household = url.searchParams.get("household") ?? undefined;

  if (step === "collect") {
    return Response.json(await collectLetters(household));
  }

  const raw = url.searchParams.get("date");
  const day = raw && DAY_RE.test(raw) ? raw : shiftDay(todayInKorea(), -1);
  return Response.json(await submitLetters(day, household));
}
