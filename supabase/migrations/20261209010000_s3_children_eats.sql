-- S3 보완 (12/9, decisions.md Q5·Q25): 아이마다 "지금 먹는 것"을 받는다
-- breast = 모유, formula = 분유, solids = 이유식, family = 밥·유아식. 여러 개
-- Q25: 이미 등록된 아이는 자동으로 채우지 않는다 → 칸은 비어 있어도 된다(기본값 빈 목록).
--      "1개 이상"은 아이 추가·고치기 화면과 서버 동작(app/children/actions.ts)에서 막는다.
--      비어 있는 아이는 첫 화면에서 한 번 묻는다.

alter table public.children
  add column eats text[] not null default '{}'
    check (eats <@ array['breast', 'formula', 'solids', 'family']::text[]);

-- 같은 집 구성원이 넣고 고칠 수 있는 칸에 eats를 더한다
grant insert (eats) on public.children to authenticated;
grant update (eats) on public.children to authenticated;

-- ─────────────────────────────────────────────────────────────
-- 되돌리기 (S3 (먹는 것), 12/13 점검표 docs/12_slice-checklist.md 5장)
-- 쓰는 법: 아래 주석을 풀어 새 마이그레이션 `…_revert_s3`로 적용한다.
-- 주의: 아이마다 적은 "지금 먹는 것"이 지워진다
-- ─────────────────────────────────────────────────────────────
-- revoke insert (eats) on public.children from authenticated;
-- alter table public.children drop column if exists eats;
