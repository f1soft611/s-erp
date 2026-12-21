# PLAN — 영업 종합캘린더 재조회 (#222)

- [ ] `SalesCalendarPage`에서 `selectedMenuPermissions` prop을 구조분해해 받는다.
- [ ] `PermissionActionGroupDefinition`(read 그룹, `조회` / `SearchIcon`, `visible: Boolean(permissions?.read)`, `disabled: data.loading`)을 만든다. 참고: `SalesDeliveryPlanStatusPage.tsx:204-210`.
- [ ] `PageHeader`에 `actionGroups`를 전달한다.
- [ ] `조회` onClick: `runSearch({ ...data.filters, keyword: keyword.trim() })`로 마지막 조회 조건 + 빠른 검색어로 재조회한다(달력 기억 날짜는 유지해야 하므로 `calendarFocus`는 덮어쓰지 않는 경로 사용, 필요 시 `data.search` 직접 호출).
- [ ] 재조회 중 탭(`view`)·달력 포커스가 유지되는지 코드 경로 확인 후 필요 시 조정한다.
- [ ] `frontend/tests/sales-calendar-page.test.tsx`에 권한 prop 포함 렌더, `조회` 클릭 시 API 재호출·조회 중 비활성·권한 없음 시 미표시 케이스를 추가하고 기존 테스트의 렌더 props를 맞춘다.
