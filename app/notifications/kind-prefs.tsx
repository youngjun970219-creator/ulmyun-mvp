"use client";

import { useState, useTransition } from "react";
import { Card, ErrorText, checkClass } from "@/components/ui";
import { PUSH_KINDS, type PushKind } from "@/lib/push-kinds";
import { setPushPref } from "./actions";

// 알림 종류별 켜기/끄기 (S7). 사람마다 설정이라 이 계정의 모든 기기에 같이 적용된다
// 누르면 바로 바뀌고, 저장에 실패하면 되돌린다
export function KindPrefs({ off }: { off: PushKind[] }) {
  const [offKinds, setOffKinds] = useState<Set<PushKind>>(() => new Set(off));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(kind: PushKind, enabled: boolean) {
    setError(null);
    const next = new Set(offKinds);
    if (enabled) next.delete(kind);
    else next.add(kind);
    setOffKinds(next);
    startTransition(async () => {
      const result = await setPushPref(kind, enabled);
      if (!result.ok) {
        setOffKinds((now) => {
          const back = new Set(now);
          if (enabled) back.add(kind);
          else back.delete(kind);
          return back;
        });
        setError("바꾸지 못했어요. 잠시 후 다시 눌러 주세요.");
      }
    });
  }

  return (
    <Card title="받을 알림">
      <p className="-mt-1 text-sm text-muted break-keep">
        끈 종류는 같은 집 사람이 기록해도 알려 드리지 않아요. 이 계정의 모든 기기에 같이 적용돼요.
      </p>
      <ul className="flex flex-col divide-y divide-line">
        {PUSH_KINDS.map(({ kind, label }) => {
          const on = !offKinds.has(kind);
          return (
            <li key={kind}>
              <label className="flex min-h-12 items-center justify-between gap-3 text-base">
                <span>{label}</span>
                <span className="flex items-center gap-2 text-sm text-muted">
                  {on ? "켜짐" : "꺼짐"}
                  <input
                    type="checkbox"
                    className={checkClass}
                    checked={on}
                    onChange={(e) => toggle(kind, e.target.checked)}
                  />
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {error && <ErrorText>{error}</ErrorText>}
    </Card>
  );
}
