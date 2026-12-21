# PLAN — #225 영업 종합캘린더 재조회

- [x] `SalesCalendarPage.tsx`에 `RefreshIcon`(`@mui/icons-material/Refresh`)과 `PermissionActionGroupDefinition` 타입을 import한다(출하계획현황과 같은 경로 패턴).
- [x] 페이지 안에서 `actions` 배열을 정의한다: `{ key: 'read', actions: [{ label: '새로고침', icon: RefreshIcon, disabled: data.loading, onClick: () => void runSearch({ ...searchValuesToFilters(detailValues), keyword: keyword.trim() }) }] }`.
- [x] `<PageHeader ... actionGroups={actions} />`로 연결한다.
- [x] `frontend/tests/sales-calendar-page.test.tsx`의 PageHeader mock 여부를 확인하고, 필요하면 actionGroups를 렌더하도록 맞춘다. (PageHeader는 mock이 아니라 실제 렌더되어 변경 불필요)
- [x] 테스트 추가: "새로고침" 버튼 클릭 시 서비스가 현재 검색어 조건으로 다시 호출된다.
- [x] 테스트 추가: 조회 중 버튼 비활성화, 재조회 실패 시 데이터 유지와 오류 메시지가 표시된다.
- [x] PR 피드백 반영: 헤더 버튼 이름·아이콘을 "조회"/검색 아이콘에서 "새로고침"/새로고침 아이콘으로 변경한다.
