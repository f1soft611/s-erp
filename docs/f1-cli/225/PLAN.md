# PLAN — #225 영업 종합캘린더 재조회

- [ ] `SalesCalendarPage.tsx`에 `SearchIcon`(`@mui/icons-material/Search`)과 `PermissionActionGroupDefinition` 타입을 import한다(출하계획현황과 같은 경로 패턴).
- [ ] 페이지 안에서 `actions` 배열을 정의한다: `{ key: 'read', actions: [{ label: '조회', icon: SearchIcon, disabled: data.loading, onClick: () => void runSearch({ ...searchValuesToFilters(detailValues), keyword: keyword.trim() }) }] }`.
- [ ] `<PageHeader ... actionGroups={actions} />`로 연결한다.
- [ ] `frontend/tests/sales-calendar-page.test.tsx`의 PageHeader mock 여부를 확인하고, 필요하면 actionGroups를 렌더하도록 맞춘다.
- [ ] 테스트 추가: "조회" 버튼 클릭 시 서비스가 현재 검색어 조건으로 다시 호출된다.
- [ ] 테스트 추가: 조회 중 버튼 비활성화, 재조회 실패 시 데이터 유지와 오류 메시지가 표시된다.
