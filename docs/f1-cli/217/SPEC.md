# SPEC — #217 영업 종합캘린더 재조회 기능

## 목표
영업 종합캘린더에서 최초 조회 이후에도 사용자가 같은 조건으로 명시적으로 다시 조회(새로고침)할 수 있게 한다.

## 현황 근거
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx:70` — `PageHeader`에 `actionGroups`가 없어 헤더에 "조회" 버튼이 없다.
- 조회 진입점은 빠른 검색창 Enter(`onDefaultSearch`)와 접힌 상세 검색 패널 안의 "조회" 버튼뿐이라 눈에 띄는 재조회 수단이 없다.
- `useSalesCalendarData.ts:64`에 `reload()`(마지막 조회 조건으로 재조회)가 이미 있으나, 페이지에서는 초기 로드 실패 재시도(`onRetry`)에만 쓰인다.
- 기준 화면 `SalesDeliveryPlanStatusPage.tsx:204-210,303`은 `PermissionActionGroupDefinition`(label '조회', `SearchIcon`, `visible: permissions.read`, `disabled: loading`)을 `PageHeader actionGroups`로 전달한다.
- `SalesCalendarPageProps.selectedMenuPermissions?: MenuPermission`가 이미 정의되어 있다(`types/salesCalendar.types.ts:124`).

## 범위
- 영업 종합캘린더 `PageHeader`에 "조회" 액션 추가. 클릭 시 `reload()`로 마지막으로 조회된 조건을 다시 서버에 요청한다.
- 로딩 중에는 버튼 비활성화.

## 비범위
- 백엔드/API 변경, 검색 조건 필드 추가, 자동 주기 갱신, 다른 화면 변경.
- 공용 `PageHeader`/`PageSearchArea` 동작 변경.

## 완료 기준
### 구현
- [x] 영업 종합캘린더 헤더에 "조회" 버튼이 표시된다.
- [x] 버튼 클릭 시 마지막 조회 조건(기간·대상·키워드)으로 서버를 재호출하고 달력/타임라인/요약을 갱신한다.
- [x] 로딩 중에는 버튼이 비활성화되며, 재조회 실패 시 기존 데이터를 유지하고 오류 메시지를 표시한다(기존 `load` 동작).
- [x] 재조회 시 열려 있던 상세 오버레이는 기존 `load` 동작대로 닫힌다(선택 초기화).
- [x] 입력 중이던 미적용 검색값이 아니라 적용된 조건으로 재조회됨을 가정과 일치하게 구현한다(아래 가정 참조).
### 검증
- [x] `frontend/tests/sales-calendar-page.test.tsx`에 헤더 "조회" 클릭 시 API 재호출·결과 갱신, 로딩 중 비활성 케이스를 추가한다.
- [ ] 관련 테스트(sales-calendar-*)와 타입체크/lint 중 구현 단계에서 필요한 것만 실행해 결과를 보고한다.

## 제약/가정
- 가정: 재조회는 "마지막으로 조회에 성공/요청한 조건"(`reload`) 기준이다. 입력창에 적용 전 편집값이 있어도 그 값은 사용하지 않는다.
- 가정: 권한은 `selectedMenuPermissions?.read`가 명시적으로 false일 때만 숨기며, 미전달 시 표시한다(현재 페이지는 권한 체크가 없어 기존 접근 동작을 바꾸지 않기 위함). 구현 시 다른 화면의 관례 확인 후 조정 가능.
- 기존 테스트의 `PageHeader` mock/렌더 방식 확인 필요.

## 미결정 사항
- 없음(위 가정으로 진행). READINESS: READY
