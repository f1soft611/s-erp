# SPEC — 영업 종합캘린더 재조회 기능 (#222)

## 목표
영업 종합캘린더에서 최초 조회 이후에도 사용자가 현재 조건으로 다시 조회(새로고침)할 수 있게 한다.

## 원인 분석(코드 근거)
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx:70` — `PageHeader`에 `actionGroups`(조회 버튼)가 없다. 기준 화면인 `SalesDeliveryPlanStatusPage.tsx:204-210,302-303`은 헤더 툴바에 `조회` 액션(`disabled: loading`)을 둔다.
- 빠른 검색 입력창은 Enter(`onDefaultSearch`)로만 조회되고 눈에 보이는 조회 버튼이 없다(`PageSearchArea.tsx:784,833-906`). 조회 버튼은 상세 검색 패널(`PageSearchArea.tsx:1191-1198`) 안에만 있으며 조회 후 패널이 닫힌다(`searchDetails`의 `closeDetails()`).
- 훅 `useSalesCalendarData`는 이미 `reload()`(마지막 조회 조건으로 재조회)를 제공하나 오류 화면 재시도(`onRetry`) 외에는 UI에 연결되어 있지 않다.
- `SalesCalendarPageProps.selectedMenuPermissions`는 이미 전달되지만(`DashboardContent.tsx:222-223`) 페이지에서 사용하지 않는다.

## 범위
- 헤더 툴바에 `조회` 버튼 추가(출하계획현황과 동일한 `PermissionActionGroupDefinition` 방식).
- 클릭 시 현재 화면에 적용된 조건으로 서버를 다시 호출해 달력·타임라인·요약을 갱신.
- 조회 중에는 버튼 비활성화(중복 호출 방지).

## 비범위
- 백엔드/API 변경, 검색 조건 필드 변경, 탭 전환 시 재조회, 자동 폴링.
- 공통 `PageSearchArea` 동작 변경.

## 완료 기준
- [x] 영업 종합캘린더 헤더에 `조회` 버튼이 표시되고, 최초 조회 완료 후에도 클릭할 수 있다.
- [x] `조회` 클릭 시 마지막으로 조회된 조건(기간·상세 조건·빠른 검색어)으로 서버를 다시 호출하고 결과가 달력/타임라인/요약에 반영된다.
- [x] 조회 중에는 `조회` 버튼이 비활성화되고, 조회 실패 시 기존 오류 메시지 영역에 오류가 표시된다.
- [x] 재조회 시 달력이 보던 날짜/보기 방식과 현재 탭이 유지된다.
- [x] 메뉴 읽기 권한이 없으면 `조회` 버튼이 보이지 않는다(출하계획현황과 동일 규칙, 아래 가정 참조).
- [x] 재조회 동작에 대한 테스트(`frontend/tests/sales-calendar-page.test.tsx`)가 추가된다.

## 제약/가정
- 이슈 본문이 짧아 "다시 조회 불가"를 "최초 조회 후 눈에 보이는 재조회 수단 부재"로 해석한다(상세 패널을 닫으면 Enter 외 수단이 없음).
- 재조회 대상 조건은 `data.reload()`가 쓰는 마지막 요청 조건이다. 빠른 검색 입력창에 미적용으로 수정된 텍스트가 있으면 그 값 적용 여부는 아래 미결정 참조(기본: 입력창 현재 값 `keyword`를 반영해 조회).
- 권한: `selectedMenuPermissions`가 undefined인 경우 기존 동작을 깨지 않도록 `permissions?.read !== false`가 아닌, 기준 화면과 같이 `Boolean(permissions?.read)`를 쓰되 테스트에서 권한 prop을 명시한다. (기존 테스트가 권한 prop 없이 렌더하면 테스트 갱신 필요.)

## 영향 범위
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx` (props 구조분해에 `selectedMenuPermissions`, `actionGroups` 추가)
- `frontend/src/pages/sales/calendar/hooks/useSalesCalendarData.ts` (필요 시 reload가 keyword 반영하도록 조정)
- `frontend/tests/sales-calendar-page.test.tsx`, 필요 시 `sales-calendar-routing.test.tsx`

## 미결정 사항
- (가정으로 진행) 재조회 시 빠른 검색 입력창의 미적용 값 반영 여부 → 반영한다.
- (가정으로 진행) 별도 아이콘 새로고침 버튼 대신 기준 화면과 같은 헤더 `조회` 액션을 사용한다.
