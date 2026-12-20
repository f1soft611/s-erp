# PLAN — #207 영업 종합캘린더 다시 조회

## 구현
- [ ] `useSalesCalendarData.ts`: `loading` 중 중복 호출을 막는 가드 추가(예: `inFlight` ref로 `reload`만 무시, 기존 search/reset 동작은 유지).
- [ ] `SalesCalendarPage.tsx`: "다시 조회" 버튼 추가(MUI Button/IconButton + RefreshIcon, `aria-label`/문구), `onClick={() => void data.reload()}`.
- [ ] 조회 중 `disabled` 처리 및 진행 표시(CircularProgress 또는 "조회 중..." 문구, `aria-busy`).
- [ ] 재조회가 달력 이동 날짜·보기 탭·키워드 입력을 건드리지 않는지 확인(필요 시 보정).

## 테스트 (`frontend/tests/sales-calendar-page.test.tsx`)
- [ ] 클릭 시 직전과 동일한 조건으로 `get` 2회째 호출 검증(키워드 검색 후 재조회로 keyword 유지 확인).
- [ ] 달력을 다음 달로 이동한 뒤 재조회해도 같은 달 제목/조건 유지 검증.
- [ ] pending promise로 조회 중 버튼 disabled + 진행 표시 + 연속 클릭 시 호출 1회 검증.
- [ ] 재조회 실패 시 기존 요약 유지, 오류 메시지 표시, 버튼 재활성화 검증.

## 검증 (구현 단계)
- [ ] `cd frontend && npx vitest run tests/sales-calendar-*.test.*` 통과.
- [ ] `npm run lint`, `npm run build`(tsc) 통과.
