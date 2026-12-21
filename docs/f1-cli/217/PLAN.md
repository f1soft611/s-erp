# PLAN — #217 영업 종합캘린더 재조회

## 구현
- [x] `SalesCalendarPage.tsx`: `SearchIcon`, `PermissionActionGroupDefinition` import 추가.
- [x] `actions` 정의: key 'read', label '조회', icon `SearchIcon`, `visible: selectedMenuPermissions?.read !== false`, `disabled: data.loading`, `onClick: () => void data.reload()`.
- [x] `<PageHeader ... actionGroups={actions} />` 로 전달.
- [x] `selectedMenuPermissions`를 props에서 구조분해해 사용.
- [x] `reload`는 적용 조건을 바꾸지 않으므로 `calendarFocus`/검색 영역 표시는 그대로 유지됨(코드 대조).

## 테스트
- [x] `sales-calendar-page.test.tsx`: 헤더 "조회" 클릭 → `get` 재호출, 동일 파라미터 확인 (테스트 추가, 미실행).
- [x] 로딩 중 버튼 disabled 확인 (테스트 추가, 미실행).
- [x] 재조회 실패 시 기존 데이터 유지 + 메시지 표시 확인 (테스트 추가, 미실행).
- [ ] 기존 `sales-calendar-*` 테스트 회귀 확인(실행 전).
- [ ] 필요 시 `npm run lint`, `tsc -b` 확인(실행 전).
