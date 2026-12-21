# SPEC — #225 영업 종합캘린더 재조회 기능 추가

## 목표
영업 종합캘린더(`frontend/src/pages/sales/calendar`)에서 최초 자동 조회 이후에도 사용자가 현재 조건으로 데이터를 다시 조회(재조회)할 수 있게 한다.

## 원인(근거)
- `useSalesCalendarData`는 이미 `reload()`(마지막 조회 조건으로 재조회)를 제공하지만 `SalesCalendarPage.tsx`는 이를 첫 조회 실패 화면의 `PageLoadBoundary onRetry`에서만 쓴다.
- `SalesCalendarPage`의 `PageHeader`에 `actionGroups`가 없어 "조회" 버튼이 없다. 기본 검색줄(`PageSearchArea`)에도 버튼이 없고 Enter(`onDefaultSearch`)나 상세검색 패널 안의 "조회" 버튼으로만 조회된다. 이 둘은 눈에 잘 띄지 않아 재조회 수단이 없는 것으로 보인다.
- 기준 화면인 출하계획현황(`SalesDeliveryPlanStatusPage.tsx:204-210`)은 `PageHeader actionGroups`에 "조회"(SearchIcon, `disabled: loading`) 버튼을 둔다.

## 범위
- `SalesCalendarPage.tsx`의 `PageHeader`에 "조회" 액션 버튼을 추가한다(출하계획현황과 같은 `PermissionActionGroupDefinition` 패턴).
- 버튼 동작: 현재 입력된 빠른 검색어와 검색조건(`detailValues`)으로 조회한다. Enter 검색(`onDefaultSearch`)과 같은 동작이다(`runSearch` 재사용).
- 조회 중에는 버튼을 비활성화한다(`data.loading`).
- 조회 실패 시 기존대로 상단 메시지 영역에 표시하고 보던 데이터는 유지한다(AGENTS.md "서버 연결 실패 화면" 규칙).
- 재조회 시 기존 hook 동작(선택된 상세 닫힘, 최신 요청만 반영)을 그대로 따른다.

## 비범위
- 백엔드 변경, 검색 조건 추가·변경, 자동 갱신(폴링).
- `PageSearchArea`·`PageHeader` 공통 컴포넌트 변경(다른 화면 영향).
- 달력/타임라인 뷰 내부 동작 변경.

## 완료 기준
- [x] 영업 종합캘린더 헤더에 "새로고침" 버튼(새로고침 아이콘)이 표시된다. (PR 피드백: 버튼 이름을 "조회"에서 "새로고침"으로 변경)
- [x] "새로고침" 버튼을 누르면 현재 검색어·검색조건으로 서버를 다시 조회하고 달력·타임라인·요약 카드가 갱신된다.
- [x] 조회 중에는 "새로고침" 버튼이 비활성화되고, 완료 후 다시 누를 수 있다.
- [x] 재조회 실패 시 기존 데이터를 유지한 채 상단 메시지 영역에 오류가 표시된다.
- [x] 기존 Enter 검색, 상세검색 조회, 초기화, 달력 이동 재조회, 첫 조회 실패 화면의 다시 시도 동작은 그대로 유지된다.
- [x] 재조회 버튼 동작을 확인하는 프론트엔드 테스트(`frontend/tests/sales-calendar-page.test.tsx`)가 추가된다.

## 제약/가정
- 가정: 종합캘린더는 현재 메뉴 권한 검사가 없는 조회 전용 화면이므로 버튼은 항상 표시한다. `selectedMenuPermissions`는 prop에 있으나 사용하지 않는다. 읽기 권한 게이트는 추가하지 않는다.
- 가정: "재조회"는 입력 중인 조건 기준이다. 출하계획현황의 "조회" 버튼과 같은 의미이다.
- 프론트엔드 AGENTS.md 규칙(기존 구조 유지, 불필요한 리팩터링 금지)을 따른다.

## 영향 범위
- 수정: `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx`
- 테스트: `frontend/tests/sales-calendar-page.test.tsx`(PageHeader/actionGroups 렌더 방식은 파일 내 mock을 확인해야 함)

## 미결정 사항
- 없음(위 가정으로 진행).
