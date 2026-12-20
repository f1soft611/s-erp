# SPEC — #207 영업 종합캘린더 다시 조회 기능 보완

READINESS: READY

## 목표
영업 종합캘린더에서 현재 조회 조건(기간·필터·키워드)과 보고 있는 날짜/보기를 유지한 채 기존 조회 API를 다시 호출하는 "다시 조회" 버튼을 추가한다.

## 범위
- `SalesCalendarPage.tsx`에 눈에 띄는 "다시 조회" 버튼(새로고침 아이콘 + 레이블, aria-label 명확) 추가.
- 버튼은 기존 `useSalesCalendarData().reload()`(마지막 요청 조건 `lastRequested`로 `fetchSalesCalendarEvents` 재호출)를 사용.
- 조회 중(`data.loading`)에는 버튼 비활성화 + 진행 표시(스피너/문구), 훅 `reload`에도 진행 중 중복 호출 가드.
- 프론트엔드 테스트 추가(`frontend/tests/sales-calendar-page.test.tsx`, 필요 시 훅 테스트).

## 비범위
- 백엔드/API 변경, 검색 영역(`PageSearchArea`) 공용 컴포넌트 수정, 자동 주기 새로고침.
- 기존 검색/초기화/달력 이동 동작 변경.

## 완료 기준
- [x] 캘린더 화면에 "다시 조회" 버튼이 있고 접근 가능한 이름(role=button)으로 찾을 수 있다.
- [x] 클릭 시 `fetchSalesCalendarEvents`가 직전 조회 조건(startDate/endDate/keyword/orderNo/itemKeyword 등)과 동일한 인자로 한 번 더 호출된다.
- [x] 재조회 후 선택한 달력 날짜(이동한 달)·보기 탭·검색 필터/키워드 입력값이 유지된다.
- [x] 조회 중에는 버튼이 비활성화되고 진행 상태가 표시되며, 연속 클릭해도 API는 1회만 호출된다(진행 중 `reload` 가드 포함).
- [x] 재조회 실패 시 기존 데이터는 유지되고 오류 메시지가 표시되며 버튼은 다시 활성화된다.
- [ ] 위 동작을 검증하는 vitest 테스트가 추가되고 기존 sales-calendar 테스트가 통과한다.

## 제약/가정
- 가정: "현재 조회 조건"은 마지막으로 요청한 조건(`lastRequested`)이다. 입력창에 입력만 하고 조회하지 않은 값은 반영하지 않는다.
- 가정: 재조회 시 상세 오버레이는 기존 load 동작대로 닫힌다(`setSelected(null)`).
- 가정: 달력 포커스는 `calendarFocus` ref가 유지하므로 날짜는 유지된다(테스트로 확인).
- 첫 로딩 중에는 `PageLoadBoundary`가 화면을 대체할 수 있으므로 버튼은 조회 완료 후 영역에 둔다.
- 저장소 명령은 이 단계에서 실행하지 않음. 테스트: `frontend`의 `vitest run`, 린트 `oxlint`.

## 근거가 있는 영향 범위
- `frontend/src/pages/sales/calendar/hooks/useSalesCalendarData.ts:27-64` — `load`는 중복 가드 없음, `reload`는 이미 존재(`lastRequested` 사용), 현재 페이지는 오류 재시도(`PageLoadBoundary onRetry`)에서만 사용.
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx:83-95` — 버튼 배치 후보(콘텐츠 영역 상단/탭 우측), `data.loading` 사용 가능.
- `frontend/tests/sales-calendar-page.test.tsx` — `PageSearchArea` 모킹, `fetchSalesCalendarEvents` 모킹 패턴 재사용.

## 미결정 사항
- 버튼 정확한 위치/문구(가정: 탭 줄 우측, "다시 조회"). 구현자가 기존 UI 톤에 맞춰 결정.
