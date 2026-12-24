# 슬라이스 되돌리기 표

- 작성일: 2026-12-13 [사용자 결정: 지난 커밋은 그대로 두고 표식으로 묶는다]
- 쓰는 법: [점검표](12_slice-checklist.md) ⑥ "되돌릴 수 있다". 슬라이스가 망가지면 이 표의 **커밋을 아래에서 위로** `git revert` 하고, **DB 되돌리기**는 마이그레이션 파일 끝 "되돌리기" 절을 새 마이그레이션으로 적용한다.
- 표식: 슬라이스가 끝난 모습을 가리키는 `slice/S번호` (GitHub에도 올림). `git show slice/S12`로 그때 모습을 본다.
- 12/13 이후 규칙: **슬라이스당 커밋 하나**. 끝낸 뒤 고칠 것이 생기면 같은 슬라이스 이름의 "고침" 커밋을 하나 더 만들고 아래 표에 적는다.

## 되돌리는 순서

- **최근 슬라이스부터** 되돌린다. 뒤 슬라이스가 앞 슬라이스의 표·화면을 쓰기 때문이다(예: S14 `records`는 S12 `prepared_foods`를 가리킨다).
- 오래된 슬라이스(S1~S38)는 뒤 슬라이스가 같은 파일을 여러 번 고쳐서 `git revert`가 충돌할 수 있다. 그때는 표식 시점과 지금을 비교(`git diff slice/S35 HEAD -- 파일`)해 손으로 고친다.

## 표

| 슬라이스 | 표식 | 커밋 (오래된 것 → 최근) | 마이그레이션 (되돌리기 절 있음) | 메모 |
|---|---|---|---|---|
| S1 로그인 | `slice/S1` | 1f1b70d · 427541a* · 87c7d87* | 없음 | *S5와 같이 고친 커밋(로그인 방식 Q2 변경) |
| S2 집 만들기 | `slice/S2` | 8af100d | `20261208000000_s2_households` | |
| S3 아이 추가 | `slice/S3` | 6359da8 | `20261209000000_s3_children` · `20261209010000_s3_children_eats` | 커밋 하나에 마이그레이션 2개 |
| S4 초대 링크 | `slice/S4` | ea571ac | `20261209020000_s4_invite` | |
| S5 초대로 들어오기 | `slice/S5` | db141eb · 499a921 · 427541a* · 87c7d87* | `20261209030000_s5_join` · `20261209040000_s5_join_email` | *S1과 같이 고친 커밋 |
| S37 디자인 기본 [기반] | `slice/S37` | 5a61c67 | 없음 | 되돌리면 이후 화면 모양이 모두 바뀐다 |
| S35 홈 머리 | `slice/S35` | 570be43 | 없음 | S40이 크게 고침 |
| S36 아이 사진 | `slice/S36` | e4c06d2 | `20261210000000_s36_child_photo` | 저장소 사진은 Storage 화면에서 비움 |
| S6 알림 켜기 | `slice/S6` | 4f0f86b · 063a819(고침) · e18c242(고침) | `20261210010000_s6_push` | 고침: 키 바뀐 구독 다시 만들기 (12/13) · [이 기기 알림 끄기] (12/13, DB 변경 없음) |
| S39 하단 탭 [기반] | `slice/S39` | 482e021 | 없음 | |
| S38 설정 정리 | `slice/S38` | 7dff6db | 없음 | |
| S40 홈 아이 카드 | `slice/S40` | 6c21da9 · b9599c7 · ca36549 | 없음 | 위치 고침·알림 종 커밋이 따로 |
| S9 냉장고 | `slice/S9` | 34982c4 | `20261213000000_s9_ingredients` | |
| S12 만든 이유식 | `slice/S12` | 7dc9354 | `20261213010000_s12_prepared_foods` | 되돌리기 전에 S14를 먼저 |
| S14 기록 표·홈 | `slice/S14` | d0a7585 · 91d121e(고침) | `20261213020000_s14_records` | 고침: home_opened 한 번만 (12/13) |
| S15 먹이기 기록 | `slice/S15` | 405ee89 | `20261213030000_s15_record_feed` | 되돌리면 기록 쓰기가 막힌다. 남은 기록은 그대로 |
| S43 홈 [먹였어요] | `slice/S43` | beb342e | 없음 | S15 저장 뒤 처리를 `lib/feed-after-save.ts`로 뺐다. S43만 되돌리면 S15 기록 화면도 이 파일 전으로 돌아간다(동작은 같음) |
| S41a 기록하기 시트 | `slice/S41a` | 850e7fc | 없음 | S15의 `/record/[childId]` 화면을 시트 안으로 옮기고 지웠다. S41a만 되돌리면 S15 기록 화면이 다시 생긴다. `lib/feed-after-save.ts`에 `sheet`·`time_chip`을 더했다 |
| S16 모유 수유 시작·쪽 바꾸기·끝 | `slice/S16` | e903b7e | `20261213040000_s16_breast_timer` | S41a 시트(`record-sheet.tsx` · `sheet-content.tsx` · `actions.ts`)와 S40 아이 카드(배지 링크 · 끝난 수유 문구)를 고쳤다. 시계 훅을 `lib/use-now.ts`로 옮겼다. 되돌리기 전에 진행 중인 수유를 끝내 둔다 |
| S17 분유 시작·끝 | `slice/S17` | bef58f7 | `20261213050000_s17_formula_timer` | S16의 `start_timer`를 바꾸고 `end_timer(uuid)`를 지우고 `end_timer(uuid, integer)`로 바꿨다. 되돌리면 S16 정의로 돌아간다(진행 중인 분유는 먼저 끝내 둔다). S16 시트 · 아이 카드 · 알림 코드를 고쳤다 |
| S42 같은 기록 알림 + 먹이기 고치기 | `slice/S42` | b06f836 | `20261213060000_s42_edit_feed` | Q48로 S16·S17 뒤에 만들고 고치기 시트를 넣었다(slices의 "DB 없음"과 달리 고치기용 마이그레이션 하나). S41a 시트 폼을 직접 보내기로 바꿨다(보낸 뒤 칸이 비던 문제). 되돌리면 고치기만 사라지고 같은 기록 알림은 코드 되돌리기로 함께 사라진다 |
| S41b 수유 먹는 중 / 다 먹었어요 | `slice/S41b` | fab2d19 | `20261213070000_s41b_finished_feed` | slices의 "DB 없음"과 달리 저장 함수와 끝 칸 넣기 권한을 더했다(표는 그대로). 되돌리면 [다 먹었어요]로 남긴 기록은 그대로 남고, 시트는 S42의 [모유 왼쪽] [모유 오른쪽] [분유] 타일로 돌아간다 |
| S20 기저귀 기록 | `slice/S20` | fb1d160 | `20261213080000_s20_diaper` | 건강 정보 기록(기저귀 · 투약 · 체온 · 성장)은 동의한 사람만 넣는 정책을 여기서 더했다. S23 · S24 · S25가 이 정책을 그대로 쓴다. 되돌리면 정책도 사라지므로 그 뒤 슬라이스가 있으면 함께 확인한다. 남은 기저귀 기록은 그대로 남는다 |
| S22 수면 시작·끝 | `slice/S22` | 06b3404 | `20261213090000_s22_sleep` | `start_timer`를 다시 정의했다(자는 중에 수유를 시작하면 잠을 끝냄, 진행 중 먹이기가 있으면 막음). 되돌리면 S17 정의로 돌아가고, 수유·잠 겹침 트리거와 잠 끝내기 정책도 사라진다. 되돌리기 전에 진행 중인 잠을 끝내 둔다. 남은 잠 기록은 그대로 남는다 |
| S23 투약 기록 | `slice/S23` | 499fd08 | `20261214010000_s23_medicine` | `record_medicine` 함수만 새로 더했다(권한은 S20 건강 정책을 그대로 씀). 되돌려도 남긴 투약 기록은 그대로 남는다. 같은 커밋에서 기록 시트 틀(S41a)의 칩 줄 shrink-0과 시트 key도 고쳤으니, S23을 되돌리면 두 문제(칩 줄이 사라짐, 다시 열 때 앞 시트 상태가 남음)가 돌아온다 |
| S29 하루 피드백 (사실 요약) | `slice/S29` | c1c8899 | (없음) | DB를 바꾸지 않았다(기존 표를 읽기만). 되돌리면 `/feedback` 화면 · `lib/day-summary.ts` · 홈 배너 "오늘 하루 정리 보기"가 사라지고, 남긴 기록과 `feedback_opened` 이벤트는 그대로 남는다 |
| S25 활동 · 노트 기록 | `slice/S25` | c122ef5 | `20261214020000_s25_activity_note` | 되돌리기 SQL은 파일 끝(`record_activity` · `record_note` 함수 지우기). 표는 바꾸지 않았다. 되돌리면 시트의 [활동] [노트] 칸 · 알림 · 하루 정리의 활동 · 노트 줄이 사라지고, 이미 남긴 활동 · 노트 기록은 records에 그대로 남는다 |
| S30a 개월 기준 표 | `slice/S30a` | 9ddccc3 | `20261214030000_s30a_month_norms` · `20261214060000_s30a_newborn_sleep` | 되돌리기 SQL은 각 파일 끝(`month_norms` 표 지우기 · 0~1개월 수면 줄 지우기). S30 편지는 `checked_on`이 있는 줄만 읽으니, 표를 지우면 편지의 개월 기준 평가만 사라진다. 지금 8줄 모두 사용자 대조 전([△]) |
| S30d 진료 신호 · 체온 · 기저귀 피 | `slice/S30d` | adb9e71 | `20261214070000_s30d_care_signals` | 되돌리기 SQL은 파일 끝(`care_signals` · `care_facts` 표, `record_temperature` 지우기, `record_diaper`를 6개 인자 S20 정의로 되돌리기). 남긴 체온 기록과 `detail.blood`는 records에 그대로 남는다. S30 편지가 `lib/care-signals.ts`를 쓰므로 S30을 먼저 되돌린다 |
| S30 육아 비서 편지 | `slice/S30` | f4e5b10 | `20261214040000_s30_daily_letter` · `20261214080000_s30_letter_batch` | 되돌리기 SQL은 각 파일 끝(편지 동의 칸 · `daily_feedback` · `set_letter_enabled`, Batch 칸). Vercel Cron(`vercel.json`)과 `/api/cron/letters`도 함께 사라진다. 되돌린 뒤 Vercel 환경변수 `SUPABASE_SECRET_KEY` · `CRON_SECRET`은 지워도 된다. 이미 만든 편지는 `daily_feedback`과 함께 사라진다 |
| DS1 디자인 토큰 원본 | `slice/DS1` | efa052f | 없음 | `git revert efa052f`. `app/globals.css`에 @theme 블록이 돌아오고 `design-tokens/` · `app/tokens.css`가 사라진다. 화면은 그대로다(값이 같음). DS2 이후를 먼저 되돌린다 |
| DS2 하드코딩 값을 토큰으로 | `slice/DS2` | 12f9d45 | 없음 | `git revert 12f9d45`. 화면 파일에 `#fdeaea`·`text-white`·그림자 값이 돌아오고 `lib/design-tokens.ts`가 사라진다. 화면은 그대로다. DS3 이후를 먼저 되돌린다 |
| DS3 뜻 토큰(글자·간격·누르는 크기) | `slice/DS3` | 609b148 | 없음 | `git revert 609b148`. 새 이름 변수가 사라지고 `@theme static`이 `@theme`로, 문서 폴더 제외 줄이 빠진다. 화면이 새 이름을 쓰기 시작한 뒤(DS4·DS7·UI)에는 그쪽을 먼저 되돌린다 |
| S24 성장 기록 | `slice/S24` | 763c63a | `20261215010000_s24_growth` (되돌리기: `drop function public.record_growth(uuid, numeric, numeric, numeric, timestamptz, text)`) | `git revert 763c63a` 뒤 새 마이그레이션으로 함수를 지운다. 남긴 성장 기록은 records에 그대로 남는다 |
| S26 오늘 기록 보기·고치기·지우기 | `slice/S26` | c6813a3 | `20261215020000_s26_edit_delete` (DB에는 `s26_edit_delete` · `s26_edit_feed_definer` 두 번에 적용. 되돌리기: `drop function public.edit_record(uuid, timestamptz, timestamptz, jsonb, text)`, `drop function public.delete_record(uuid)`, 7칸 `edit_feed` 지우고 `20261213060000_s42_edit_feed.sql`의 6칸 `edit_feed` 다시 만들기) | `git revert c6813a3` 뒤 새 마이그레이션으로 함수를 되돌린다. 지운 기록은 deleted_at만 붙어 남아 있고, 이유식 개수는 되돌리지 않는다 |
| S9a 냉장고 보관 위치·기한 | `slice/S9a` | 48844d6 | `20261219010000_s9a_storage_expiry` (되돌리기: 세 함수 `set_ingredient_storage` · `set_ingredient_expiry` · `delete_ingredient` 지우기, 칸 권한 거두기, `storage` · `expires_on` · `category` 칸 지우기. 파일 끝 주석) | `git revert 48844d6` 뒤 새 마이그레이션으로 되돌린다. 적어 둔 위치·기한은 사라지고 재료 줄은 남는다. 지운 재료는 계속 숨겨진다 |
| S9b 재료 담기 화면 | `slice/S9b` | 0f76d99 | `20261219020000_s9b_add_count` (되돌리기: `add_ingredient()`를 S9 모양으로 되돌리고 `add_count` 칸 지우기. 파일 끝 주석) | `git revert 0f76d99` 뒤 새 마이그레이션으로 되돌린다. 넣은 횟수만 사라지고 재료는 그대로 남는다. 되돌리면 냉장고 화면의 예전 "재료 넣기" 칸이 돌아온다 |
| S9c 담았어요 + 위치·기한 고르기 | `slice/S9c` | e17df91 | 없음 | `git revert e17df91`. 화면만 사라지고 재료 · 위치 · 기한은 그대로 남는다 |
| S10b 재료 사진으로 담기 (Gemini) | `slice/S10b` | 9ff9454 | `20261219030000_s10b_photo_scans` (되돌리기: 저장소 `photo-scans`의 사진을 먼저 비운 뒤 파일 끝 주석 SQL로 표·함수·정책·동의 칸 지우기) | `git revert 9ff9454` 뒤 새 마이그레이션으로 되돌린다. 사진 담기 화면·기록만 사라지고, 냉장고에 넣은 재료는 그대로 남는다 |
| S10b 고치기: 하루 상한 없앰 (12/20) | (`slice/S10b` 뒤) | b1ae8aa | `20261220000000_s10b_no_daily_limit` (되돌리기: S10b 마이그레이션의 `start_photo_scan` 정의를 다시 실행. 파일 끝 주석) | `git revert b1ae8aa` 뒤 위 SQL로 되돌린다. 데이터는 바뀌지 않는다 |
| S10a 영수증·주문내역으로 담기 (휴대폰이 읽고 가린 글자만 Gemini) | `slice/S10a` | b55c9ae | `20261220010000_s10a_receipt_text` (되돌리기: 영수증·주문내역 스캔 사진을 저장소에서 먼저 지운 뒤 파일 끝 주석 SQL로 스캔 줄·동의 함수·동의 칸을 지우고 `start_photo_scan`을 S10b 고치기 정의로 다시 실행) | `git revert b55c9ae` 뒤 위 SQL로 되돌린다. 영수증 탭·설정 칸만 사라지고, 냉장고에 넣은 재료는 그대로 남는다 |
| S10a 고치기: 재료 사진 · 영수증 칸이 바로 바뀌게 (12/20) | (`slice/S10a` 뒤) | b9e5801 | 없음 | `git revert b9e5801`. 칸은 다시 서버를 거쳐 바뀐다 |
| 서울 이사: DB·서버를 한국으로 (12/20) | (표식 없음) | 8e9b9ac | 새 마이그레이션 없음. 서울 프로젝트 `cmxazwatznalyrxnlcrh`에 지금까지의 마이그레이션을 모두 적용(DB 기록에는 `s10b_no_daily_limit`·`s26_edit_feed_definer`가 앞 항목에 합쳐져 따로 없고, 옛 DB에만 있던 새 표 RLS 자동 켜기를 `seoul_rls_auto_enable`로 더함). 데이터·로그인 계정·사진 10장 복사 후 표별 줄 수·내용 지문 같음 확인 | 되돌리기: Vercel `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`·`SUPABASE_SECRET_KEY`를 옛 시드니 값(`.env.local`의 `# OLD_` 줄)으로 돌리고 `git revert` 뒤 다시 배포. 이사 뒤 서울에 새로 쌓인 기록은 옛 DB에 없으니 되돌릴 때 따로 옮긴다 |
| S7 알림 종류별 끄기 | `slice/S7` | 0d8c118 | `20261220020000_s7_push_prefs`, `20261220030000_s7_drop_old_targets` (되돌리기: 앞 파일 끝 주석. 옛 함수를 먼저 다시 만든 뒤 코드를 되돌리고, 그다음 새 함수 · 표를 지운다) | `git revert` 뒤 위 SQL. 끈 종류 설정만 사라지고(모두 다시 켜짐) 기록은 그대로다 |
| S9e 재료 기한 알림 | `slice/S9e` | 5280f7e | `20261220040000_s9e_expiry_push` (되돌리기: 파일 끝 주석. 함수 · "재료 기한" 설정 줄을 지우고 종류 검사를 S7로) | `git revert` 뒤 위 SQL. vercel.json의 아침 크론도 같이 빠진다. 재료 · 기한은 그대로다 |
| S58 기념일 카드 | `slice/S58` | ad22e1d | 없음 | `git revert`만 하면 된다. 홈 카드와 `lib/anniversary.ts`만 빠지고 데이터는 그대로다 |
| S31a 홈 오늘 패턴 원형 | `slice/S31a` | 55e0e3b | 없음 | `git revert`만 하면 된다. 홈 카드 · `lib/today-pattern.ts` · 이벤트 액션만 빠지고 데이터는 그대로다 |
| S31b 홈 오늘 패턴 타임라인 | `slice/S31b` | 635cd1a | 없음 | `git revert`만 하면 된다. 타임라인 보기 · 칩 링크 · 기록 화면 "홈으로" 돌아가기만 빠지고 데이터는 그대로다 |
| S55a 생활 패턴 7일 띠 | `slice/S55a` | 0d362a0 | 없음 | `git revert`만 하면 된다. `/patterns` 화면 · 캘린더 바로가기 · 계산 파일만 빠지고 데이터는 그대로다 |
| S32 수유량 변화 그래프 | `slice/S32` | 6c72c6f | 없음 | 막대 높이 고침 545d7c7을 먼저, 그다음 이 커밋을 `git revert`한다. 그래프 탭 · 계산 파일만 빠지고 데이터는 그대로다 |
| S33 수면·기저귀 그래프 | `slice/S33` | 808e0bd | 없음 | `git revert`만 하면 된다. 그래프 고르기 · 수면 · 기저귀 막대만 빠지고 데이터는 그대로다. S32를 되돌릴 때는 이 커밋을 먼저 되돌린다 |
| S59 아이 정보: 성별 · 순서 · 지우기 | `slice/S59` | 449ada6 | `20261222000000_s59_child_info` (되돌리기: 파일 끝 주석. 함수 셋 · 칸 둘을 지운다) | `git revert`와 배포를 먼저, 그다음 위 SQL(코드가 `sort_order`를 읽으므로 순서가 중요). 고른 성별 · 바꾼 순서는 사라지고, 지운 아이는 숨은 채로 남는다 |
| S71 인계 빈틈 다섯 가지 | `slice/S71` | fb85773 · 582fac1 | `20261222010000_s71_end_timer_anyone` (DB 안 이름 `s70_end_timer_anyone`. 되돌리기: 파일 끝 주석) | 582fac1 → fb85773 순서로 `git revert`와 배포를 먼저, 그다음 SQL. 대신 끝낸 기록은 그대로 남는다 |
| S9d 준비: 재료 이름 목록 표 | 없음 (S9d 화면 전) | `git log --grep "S9d 준비"` | `20261223000000_ingredient_catalog` (되돌리기: 파일 끝 주석. 돌려 보지는 않음) | 앱 코드가 아직 쓰지 않아 SQL만 적용해도 된다. 냉장고 재료 이름 · 수량은 남고 연결만 사라진다 |
| S9d 준비: 다른 이름도 잇기 | 없음 (S9d 화면 전) | `git log --grep "다른 이름도 잇기"` | `20261224000000_ingredient_alias_link` (되돌리기: 파일 끝 주석. 취소하는 시험으로 돌려 봄) | SQL만 적용해도 된다. 다른 이름으로 이은 연결만 풀리고, 똑같은 이름의 연결은 남는다. 목록 표까지 되돌릴 때는 이것을 먼저 |
| S72 홈 알림 켜기 안내 | `slice/S72` | 4d7a355 | 없음 | `git revert`만 하면 된다. 홈 카드만 빠지고, 켜 둔 알림은 그대로 온다 |
| S73 알림이 갔는지 보이기 | `slice/S73` | 10918ff | `20261224010000_s73_push_status` (되돌리기: 파일 끝 주석) | `git revert`와 배포를 먼저, 그다음 SQL. 함수만 빠지고 데이터는 그대로다. 알림도 그대로 간다 |
| S74 먹인 알림에 남은 양 | `slice/S74` | 1faca70 | 없음 | `git revert`만 하면 된다. 알림 글에서 남은 양만 빠진다 |
| S75 홈 어제·오늘 가르기 | `slice/S75` | 879e3ce | 없음 | `git revert`만 하면 된다. 홈 칸이 날짜와 상관없이 마지막 기록을 크게 보여 주던 때로 돌아간다 |
| S76 로그아웃은 누른 기기만 | `slice/S76` | `git log --grep "^S76"` | 없음 | `git revert`만 하면 된다. 로그아웃하면 그 계정의 모든 기기가 풀리던 때로 돌아간다 |

## DB 되돌리기 확인

- 2026-12-13: S14 → S12 → S9 → S6 되돌리기 SQL을 한 번에 실행하고 바로 취소하는 방식으로 확인했다. 오류 없이 돌았고, 취소 뒤 표 8개와 데이터는 그대로였다.
- Supabase에 남은 마이그레이션 번호는 적용한 시각이라 파일 이름 날짜와 다르다(예: 파일 `20261213020000_s14_records`, DB `20261212231131 s14_records`). 이름(`s14_records`)으로 맞춰 본다. 지금처럼 연결 도구로만 적용하면 문제없다. Supabase CLI로 옮길 때는 번호를 먼저 맞춘다.
