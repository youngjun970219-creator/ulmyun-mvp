"use client";

import { useActionState, useState } from "react";
import { Card, ErrorText, Field, buttonClass, checkClass, inputClass } from "@/components/ui";
import { deleteRecord, editRecord, type SimpleFormState } from "@/app/(tabs)/record/actions";
import {
  ACTIVITY_TYPE_LABEL,
  DIAPER_COLOR_LABEL,
  DIAPER_TEXTURE_LABEL,
  DIAPER_TYPE_LABEL,
  FEED_MEMO_MAX,
  GROWTH_FIELDS,
  GROWTH_RANGE,
  MEDICINE_NAME_MAX,
  MEDICINE_UNIT_LABEL,
  NOTE_MAX,
  TEMP_MAX,
  TEMP_MIN,
} from "@/app/(tabs)/record/feed";

export type EditableRecord = {
  id: string;
  kind: string;
  /** 한국 시간 "YYYY-MM-DDTHH:mm" */
  start: string;
  startIso: string;
  end: string | null;
  endIso: string | null;
  memo: string | null;
  detail: Record<string, unknown>;
};

const val = (v: unknown) => (v === null || v === undefined ? "" : String(v));

// 기록 칸 고치기 (S26): 기저귀 · 잠 · 약 · 체온 · 성장 · 활동 · 노트. 저장할 때와 같은 칸, 같은 범위
export function EditRecordForm({ record, backHome = false }: { record: EditableRecord; backHome?: boolean }) {
  const [state, action, pending] = useActionState<SimpleFormState, FormData>(editRecord, {
    status: "idle",
  });
  const d = record.detail;
  const [diaperType, setDiaperType] = useState(val(d.type) || "pee");

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="record_id" value={record.id} />
      {backHome && <input type="hidden" name="back" value="home" />}
      <input type="hidden" name="kind" value={record.kind} />
      <input type="hidden" name="orig_start" value={record.startIso} />

      {record.kind === "diaper" && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base font-semibold">종류</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(DIAPER_TYPE_LABEL).map(([k, label]) => (
                <label
                  key={k}
                  className={`${buttonClass.small} ${diaperType === k ? "border-coral bg-coral-soft" : ""}`}
                >
                  <input
                    type="radio"
                    name="type"
                    value={k}
                    checked={diaperType === k}
                    onChange={() => setDiaperType(k)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {diaperType !== "pee" && (
            <>
              <Field label="색 (선택)">
                <select name="color" defaultValue={val(d.color)} className={inputClass}>
                  <option value="">안 적음</option>
                  {Object.entries(DIAPER_COLOR_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="상태 (선택)">
                <select name="texture" defaultValue={val(d.texture)} className={inputClass}>
                  <option value="">안 적음</option>
                  {Object.entries(DIAPER_TEXTURE_LABEL).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <label className="flex items-center gap-3">
                <input type="checkbox" name="blood" value="1" defaultChecked={d.blood === true} className={checkClass} />
                피가 보였어요
              </label>
            </>
          )}
        </>
      )}

      {record.kind === "activity" && (
        <>
          <Field label="활동">
            <select name="type" defaultValue={val(d.type) || "play"} className={inputClass}>
              {Object.entries(ACTIVITY_TYPE_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="걸린 시간 (분, 선택)">
            <input
              name="minutes"
              type="number"
              inputMode="numeric"
              min={1}
              max={720}
              step={1}
              defaultValue={val(d.minutes)}
              className={inputClass}
            />
          </Field>
        </>
      )}

      {record.kind === "medicine" && (
        <>
          <Field label="약 이름">
            <input name="name" required maxLength={MEDICINE_NAME_MAX} defaultValue={val(d.name)} className={inputClass} />
          </Field>
          <Field label="먹인 양">
            <input
              name="amount"
              type="number"
              inputMode="decimal"
              required
              min={0.01}
              max={1000}
              step={0.01}
              defaultValue={val(d.amount)}
              className={inputClass}
            />
          </Field>
          <Field label="단위">
            <select name="unit" defaultValue={val(d.unit) || "ml"} className={inputClass}>
              {Object.entries(MEDICINE_UNIT_LABEL).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </>
      )}

      {record.kind === "temperature" && (
        <Field label="체온 (℃)">
          <input
            name="celsius"
            type="number"
            inputMode="decimal"
            required
            min={TEMP_MIN}
            max={TEMP_MAX}
            step={0.1}
            defaultValue={val(d.celsius)}
            className={inputClass}
          />
        </Field>
      )}

      {record.kind === "growth" &&
        GROWTH_FIELDS.map((f) => {
          const r = GROWTH_RANGE[f];
          return (
            <Field key={f} label={`${r.label} (${r.unit}, 선택)`}>
              <input
                name={f}
                type="number"
                inputMode="decimal"
                min={r.min}
                max={r.max}
                step={r.step}
                defaultValue={val(d[f])}
                className={inputClass}
              />
            </Field>
          );
        })}

      <Field label={record.kind === "sleep" ? "잠든 시각" : "시각"}>
        <input name="started" type="datetime-local" required defaultValue={record.start} className={inputClass} />
      </Field>
      {record.kind === "sleep" && record.end && (
        <>
          <input type="hidden" name="has_end" value="1" />
          <input type="hidden" name="orig_end" value={record.endIso ?? ""} />
          <Field label="깬 시각">
            <input name="ended" type="datetime-local" required defaultValue={record.end} className={inputClass} />
          </Field>
        </>
      )}

      {record.kind === "note" ? (
        <Field label="노트">
          <textarea
            name="memo"
            rows={4}
            required
            maxLength={NOTE_MAX}
            defaultValue={record.memo ?? ""}
            className={`${inputClass} py-3`}
          />
        </Field>
      ) : (
        <Field label="메모 (선택)">
          <textarea
            name="memo"
            rows={2}
            maxLength={FEED_MEMO_MAX}
            defaultValue={record.memo ?? ""}
            className={`${inputClass} py-3`}
          />
        </Field>
      )}

      {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
      <button type="submit" disabled={pending} className={buttonClass.primary}>
        {pending ? "저장 중…" : "고친 내용 저장"}
      </button>
    </form>
  );
}

// [지우기] → 확인 한 번 → 지운다 (브라우저 확인 창 대신 화면 안에서 묻는다)
export function DeleteRecord({ id, backHome = false }: { id: string; backHome?: boolean }) {
  const [state, action, pending] = useActionState<SimpleFormState, FormData>(deleteRecord, {
    status: "idle",
  });
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className={buttonClass.secondary}>
        지우기
      </button>
    );
  }
  return (
    <Card className="gap-3">
      <p className="font-semibold break-keep">이 기록을 지울까요?</p>
      <p className="text-sm text-muted break-keep">
        목록과 홈에서 사라져요. 준비된 이유식에서 고른 기록이면 그 이유식이 1개 돌아와요.
      </p>
      <form action={action} className="flex gap-2">
        <input type="hidden" name="record_id" value={id} />
        {backHome && <input type="hidden" name="back" value="home" />}
        <button type="button" onClick={() => setAsking(false)} className={`${buttonClass.secondary} flex-1`}>
          그만두기
        </button>
        <button type="submit" disabled={pending} className={`${buttonClass.primary} flex-1`}>
          {pending ? "지우는 중…" : "지우기"}
        </button>
      </form>
      {state.status === "error" && <ErrorText>{state.message}</ErrorText>}
    </Card>
  );
}
