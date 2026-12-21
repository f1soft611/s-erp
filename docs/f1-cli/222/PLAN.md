# PLAN — 영업 종합캘린더 재조회 (#222)

- [x] `SalesCalendarPage`에서 `selectedMenuPermissions` prop을 구조분해해 받는다.
- [x] `PermissionActionGroupDefinition`(read 그룹, `조회` / `SearchIcon`, `visible: Boolean(permissions?.read)`, `disabled: data.loading`)을 만든다. 참고: `SalesDeliveryPlanStatusPage.tsx:204-210`.
- [x] `PageHeader`에 `actionGroups`를 전달한다.
- [x] `조회` onClick: `data.search({ ...data.filters, keyword: keyword.trim() })`로 마지막 조회 조건 + 빠른 검색어로 재조회한다(`calendarFocus`를 덮어쓰지 않도록 `runSearch` 대신 직접 호출).
- [x] 재조회 중 탭(`view`)·달력 포커스가 유지되는지 코드 경로 확인(탭/포커스 상태는 훅·ref에 있어 재조회로 바뀌지 않음).
- [x] `frontend/tests/sales-calendar-page.test.tsx`에 권한 prop 포함 렌더, `조회` 클릭 시 API 재호출·탭 유지, 권한 없음 시 미표시 케이스를 추가했다.
