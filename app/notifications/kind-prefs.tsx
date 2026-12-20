"use client";

import { useState, useTransition } from "react";
import { Card, ErrorText, checkClass } from "@/components/ui";
import { PUSH_KINDS, type PushKind } from "@/lib/push-kinds";
import { setPushPref } from "./actions";

// 알림 종류별 켜기/끄기 (S7). 사람마다 설정이라 이 계정의 모든 기기에 같이 적용된다
// 누르면 바로 바뀌고, 저장에 실패하면 되돌린다
export function KindPrefs({ on }: { on: PushKind[] }) {
  const [onKinds, setOnKinds] = useState<Set<PushKind>>(() => new Set(on));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggle(kind: PushKind, enabled: boolean) {
    setError(null);
    const next = new Set(onKinds);
    if (enabled) next.add(kind);
    else next.delete(kind);
    setOnKinds(next);
    startTransition(async () => {
      const result = await setPushPref(kind, enabled);
      if (!result.ok) {
        setOnKinds((now) => {
          const back = new Set(now);
          if (enabled) back.delete(kind);
          else back.add(kind);
          return back;
        });
        setError("바꾸지 못했어요. 잠시 후 다시 눌러 주세요.");
      }
    });
  }

  return (
    <Card title="받을 알림">
      <p className="-mt-1 text-sm text-muted break-keep">
        끈 종류는 알려 드리지 않아요. 이 계정의 모든 기기에 같이 적용돼요.
      </p>
      <ul className="flex flex-col divide-y divide-line">
        {PUSH_KINDS.map((item) => {
          const { kind, label } = item;
          const hint = "hint" in item ? item.hint : null;
          const isOn = onKinds.has(kind);
          return (
            <li key={kind}>
              <label className="flex min-h-12 items-center justify-between gap-3 py-1 text-base">
                <span className="flex flex-col">
                  {label}
                  {hint && <span className="text-sm text-muted break-keep">{hint}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-2 text-sm text-muted">
                  {isOn ? "켜짐" : "꺼짐"}
                  <input
                    type="checkbox"
                    className={checkClass}
                    checked={isOn}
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
