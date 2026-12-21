# PLAN — 이슈 #219

- [ ] `PageSearchArea.tsx`의 조회/기본조회 흐름과 `sales-calendar-page.test.tsx`를 읽어 현재 재조회 가능 여부와 테스트 패턴 파악
- [ ] 재현 테스트 작성(동일 조건 재조회 시 `fetchSalesCalendarEvents` 재호출, 실패 후 재시도)
- [x] `SalesCalendarPage.tsx`에 재조회 버튼 추가(`data.reload`, `data.loading` 시 비활성, aria-label 부여)
- [ ] 필요 시 `useSalesCalendarData.ts`의 `reload`/오류 처리 보완(검증 오류 후 상태, 최신 요청만 반영 유지)
- [ ] 탭 전환 무재조회·선택 해제 동작 회귀 확인 테스트
- [ ] 관련 테스트(`sales-calendar-*`)만 실행해 통과 확인, 타입체크/린트 관련 범위 확인
