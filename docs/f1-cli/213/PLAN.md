# PLAN — 영업 종합캘린더 재조회 (#213)

## 구현
- [x] `SalesCalendarPage.tsx` 탭 행을 Tabs + 우측 "재조회" 버튼 flex 행으로 감싼다(`justifyContent: space-between`, 탭 전환 동작 불변).
- [x] 버튼 `onClick={() => void data.reload()}`, `disabled={data.loading}`, 라벨/aria-label "재조회" (선택: `RefreshRoundedIcon` startIcon).
- [x] 좁은 화면에서 탭과 버튼이 깨지지 않도록 `flexWrap`/`gap` 확인.
- [x] `useSalesCalendarData.reload`가 마지막 적용 조건을 쓰는지 재확인하고, 이상이 없으면 훅은 수정하지 않는다.

## 테스트 (`frontend/tests/sales-calendar-page.test.tsx`)
- [x] 초기 로드 후 "재조회" 버튼이 노출되고, 클릭 시 `get`이 동일 필터로 2번째 호출된다.
- [x] 응답이 바뀌면 요약 카드 값이 갱신된다.
- [x] 조회 중(pending promise)에는 버튼이 disabled이다.
- [x] 재조회 실패 시 오류 메시지가 표시된다.
- [x] 다른 탭(타임라인/품목별)에서도 버튼이 보인다.
- [x] 키워드를 입력만 하고 재조회하면 이전 적용 키워드로 호출된다.

## 검증
- [ ] `frontend`에서 종합캘린더 관련 vitest(`sales-calendar-*.test.*`) 실행해 통과 확인(package.json의 test 명령 확인 후). — 이 환경에서는 명령 실행 도구가 없어 미실행
- [ ] 타입체크/린트 통과 확인. — 미실행
- [x] 완료 기준 체크박스 대조(코드·테스트 작성 기준).
