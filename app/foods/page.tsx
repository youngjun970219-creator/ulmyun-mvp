import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentMember } from "@/lib/household";
import { mustRead } from "@/lib/must-read";
import { RefreshOnReturn } from "@/app/refresh-on-return";
import { madeOnText } from "@/lib/prepared-foods";
import {
  Card,
  Loading,
  Page,
  PageTitle,
  TextLink,
  buttonClass,
} from "@/components/ui";
import { SavedToast } from "@/app/saved-toast";
import { CountButtons } from "./count-buttons";

// 준비된 이유식 (S12, Q7): 집 공용 목록 하나. 남은 개수 · 만든 날짜. 0개는 빠진다. 보관 기한 경고 없음
// 지금 입구는 홈의 "준비된 이유식 ›" 한 줄(S43 전까지 임시), 나중에 이유식 화면의 "준비" 탭(S46a)
export default function FoodsPage() {
  return (
    <Page>
      <RefreshOnReturn />
      <TextLink href="/" className="-ml-2 self-start no-underline">
        ← 홈
      </TextLink>
      <PageTitle sub="만들어 둔 이유식과 남은 개수를 같은 집 사람이 함께 봐요.">
        준비된 이유식
      </PageTitle>
      <Link href="/foods/new" className={buttonClass.primary}>
        <Plus aria-hidden size={22} className="mr-1" />
        만든 이유식 남기기
      </Link>
      <Suspense fallback={<Loading />}>
        <FoodsContent />
      </Suspense>
      <SavedToast />
    </Page>
  );
}

type FoodRow = { id: string; name: string; count: number; made_on: string };

async function FoodsContent() {
  const { user, member } = await getCurrentMember();
  if (!user) redirect("/login");
  if (!member) redirect("/start");

  const supabase = await createClient();
  const read = await supabase
    .from("prepared_foods")
    .select("id, name, count, made_on")
    .eq("household_id", member.household_id)
    .is("deleted_at", null)
    .gt("count", 0)
    .order("made_on", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<FoodRow[]>();
  mustRead(read);
  const foods = read.data ?? [];

  return (
    <Card title={`남은 이유식${foods.length ? ` ${foods.length}가지` : ""}`}>
      {foods.length === 0 ? (
        <p className="py-6 text-center text-muted">
          아직 준비된 이유식이 없어요
        </p>
      ) : (
        <ul className="-mx-1 flex flex-col">
          {foods.map((food) => (
            <li
              key={food.id}
              className="flex items-center gap-3 border-t border-line px-1 py-3 first:border-t-0"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-lg font-bold">{food.name}</span>
                <span className="text-sm text-muted">
                  {madeOnText(food.made_on)} 만듦
                </span>
              </div>
              <CountButtons id={food.id} name={food.name} count={food.count} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
