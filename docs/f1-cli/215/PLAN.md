# PLAN — #215 영업 종합캘린더 검색 결과 없음 안내

- [ ] `SalesCalendarPage.tsx`, `sales-calendar-page.test.tsx`의 result(0) 케이스와 FullCalendar mock 방식 재확인
- [ ] `components/SalesCalendarEmptyNotice.tsx` 추가: 문구 "조회된 일정이 없습니다", `role="status"`, `data-testid="sales-calendar-empty"`
- [ ] `SalesCalendarPage.tsx`에서 `showEmpty = data.loaded && !data.loading && !data.error && data.events.length === 0` 계산 후 `body` 상단(세 보기 공통)에 안내 렌더
- [ ] 테스트: 0건 조회 시 달력/업체별/품목별 각각 안내 표시
- [ ] 테스트: 최초 조회 중, 조회 오류(메시지 표시), 첫 조회 네트워크 실패 화면에서 안내 미표시
- [ ] 테스트: 0건 → 재조회로 일정 존재 시 안내 사라지고 일정 표시
- [ ] 테스트: 일정이 있을 때 안내 없음(기존 테스트 회귀 확인)
- [ ] frontend에서 `npm test`, `npm run lint`, `npm run build` 실행·확인
- [ ] 완료 기준 체크박스 갱신
