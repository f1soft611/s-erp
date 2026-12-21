# PLAN — #217 영업 종합캘린더 재조회

## 구현
- [ ] `SalesCalendarPage.tsx`: `SearchIcon`, `PermissionActionGroupDefinition` import 추가(경로는 `SalesDeliveryPlanStatusPage.tsx` 참고).
- [ ] `actions` 정의: key 'read', label '조회', icon `SearchIcon`, `visible`(권한 가정 반영), `disabled: data.loading`, `onClick: () => void data.reload()`.
- [ ] `<PageHeader ... actionGroups={actions} />` 로 전달.
- [ ] `selectedMenuPermissions`를 props에서 구조분해해 사용(필요 시).
- [ ] `reload` 후에도 달력 기억 날짜(`calendarFocus`)와 검색 영역 표시 상태가 일관되는지 확인(적용 조건이 바뀌지 않으므로 유지).

## 테스트
- [ ] `sales-calendar-page.test.tsx`: 헤더 "조회" 클릭 → `get` 재호출 및 동일 파라미터 확인.
- [ ] 로딩 중 버튼 disabled 확인.
- [ ] 재조회 실패 시 기존 데이터 유지 + 메시지 표시 확인.
- [ ] 기존 `sales-calendar-*` 테스트 회귀 확인(관련 파일만 실행: `npx vitest run tests/sales-calendar-page.test.tsx` 등).
- [ ] 필요 시 `npm run lint`, `tsc -b` 확인.
