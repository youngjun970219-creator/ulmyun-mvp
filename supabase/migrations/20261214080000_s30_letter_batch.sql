-- S30 다시 씀: 육아 비서 편지 (decisions.md Q51, 12/14)
-- 바뀌는 것
--   1. 편지는 밤에 서버가 한꺼번에 만든다(Message Batches API). 쓰기는 서버 비밀 키(service role)로만 한다
--      → 로그인한 사람이 부르던 claim_daily_letter() · finish_daily_letter()는 지운다
--   2. 편지는 칸별 JSON(sections)으로 남는다: greeting 인사 · sick 아픈 날 · day 어제 하루 · mood 기분 · thanks 고마움
--      검사에 걸린 칸은 빠진 채로 남는다. 진료 신호 · 오늘 챙길 것 · 아래 줄은 서버가 화면에서 그때그때 만든다(저장 안 함)
--   3. input: AI에 보낸 사실(검사할 때 다시 씀). batch_id: 보낸 Batch 번호
-- 앱 사용자는 지금처럼 같은 집 편지를 읽기만 한다(daily_feedback_select 그대로)

alter table public.daily_feedback
  add column sections jsonb,
  add column input jsonb,
  add column batch_id text,
  add column sent_at timestamptz;

alter table public.daily_feedback drop constraint daily_feedback_check1;
alter table public.daily_feedback
  add constraint daily_feedback_ai_body check (
    source is distinct from 'ai' or sections is not null or text is not null
  ),
  add constraint daily_feedback_pending_batch check (status <> 'pending' or batch_id is not null);

-- 예전 방식(화면을 열 때 만들기)에서 남은 pending 줄이 있으면 위 검사에 걸리므로 먼저 확인했다: 0줄(12/14)

create index daily_feedback_batch_idx on public.daily_feedback (batch_id) where status = 'pending';

drop function if exists public.claim_daily_letter(uuid, date);
drop function if exists public.finish_daily_letter(uuid, date, text, text, text, text, text);

comment on table public.daily_feedback is 'S30 육아 비서 편지(Q51). 집·아이·날짜마다 하나. 밤 Batch로 서버가 쓴다. source=template이면 AI 칸 없이 사실 요약과 서버 칸만';

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S30 Q51): 아래 주석을 풀어 새 마이그레이션 `…_revert_s30_letter_batch`로 적용한다
-- claim/finish 함수는 20261214040000_s30_daily_letter.sql의 3 · 4번을 그대로 다시 실행한다
-- ─────────────────────────────────────────────────────────────
-- drop index if exists public.daily_feedback_batch_idx;
-- delete from public.daily_feedback where text is null and source = 'ai';
-- alter table public.daily_feedback drop constraint daily_feedback_pending_batch;
-- alter table public.daily_feedback drop constraint daily_feedback_ai_body;
-- alter table public.daily_feedback add constraint daily_feedback_check1 check (
--   (source is distinct from 'ai') or (text is not null and char_length(text) between 1 and 600));
-- alter table public.daily_feedback drop column sent_at, drop column batch_id, drop column input, drop column sections;
