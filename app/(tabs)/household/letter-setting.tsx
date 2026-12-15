"use client";

import { useState, useTransition } from "react";
import { Mail } from "lucide-react";
import { checkClass } from "@/components/ui";
import { setLetterEnabled } from "./actions";

// 설정 › 앱 설정 › 육아 비서 편지 (S30). 기본 꺼짐. 끄면 편지는 만들지 않고 사실 요약만 보인다
// 12/14 사용자 결정: 건강 정보(체온 · 약 · 기저귀 메모) 동의를 이 편지 동의 하나로 합친다 (decisions.md Q51)
// 문구에 넣는 것: 보내는 항목 · 받는 곳(Anthropic, 미국) · 보관(Batch 29일) · AI가 쓴다는 사실 · 끄는 방법
export function LetterSetting({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setOn(next);
    setError(false);
    startTransition(async () => {
      const res = await setLetterEnabled(next);
      if (!res.ok) {
        setOn(!next);
        setError(true);
      }
    });
  }

  return (
    <li className="border-t border-line px-5 py-3 first:border-t-0">
      <label className="flex items-start gap-3">
        <Mail aria-hidden size={22} className="mt-0.5 shrink-0 text-coral" />
        <span className="flex flex-1 flex-col gap-1">
          <span className="text-lg font-semibold">AI 하루 편지 (육아 비서)</span>
          <span className="text-sm leading-relaxed text-muted break-keep">
            매일 밤 AI가 전날 기록으로 편지를 써요. 이를 위해 아이 별명 · 개월 수 · 전날 기록의
            숫자(먹인 횟수 · 분유 양 · 기저귀 · 잠 · 활동)와 <b>건강 정보(체온 · 약 이름과 먹인 시각 ·
            기저귀 메모)</b>를 AI 서비스(Anthropic, 미국)로 보내요. 보내는 곳에서 최대 29일 보관한 뒤
            지워요. 알레르기 · 노트 · 사진 · 약 양은 보내지 않아요.
          </span>
          <span className="text-sm leading-relaxed text-muted break-keep">
            편지는 AI가 쓴 참고용 글이며 의학적 판단이 아니에요. 보호자 본인이 동의하는 것이고, 우리 집
            모두에게 같이 켜지고 꺼져요. 끄면 다음 밤부터 보내지 않아요.
          </span>
          {error && (
            <span role="alert" className="text-sm text-danger">
              바꾸지 못했어요. 잠시 후 다시 눌러 주세요.
            </span>
          )}
        </span>
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(e) => change(e.target.checked)}
          className={`${checkClass} mt-1`}
          aria-label="AI 하루 편지 받기 (건강 정보 보내기 동의)"
        />
      </label>
    </li>
  );
}
