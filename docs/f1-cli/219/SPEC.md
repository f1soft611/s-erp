# SPEC — 이슈 #219 영업 종합캘린더 다시 조회

## 목표
영업 종합캘린더에서 사용자가 현재(마지막 조회 성공) 조건 그대로 서버 데이터를 다시 조회할 수 있게 한다. 조회 실패 후에도 화면에서 다시 시도할 수 있어야 한다.

## 범위 / 비범위
- 범위: `frontend/src/pages/sales/calendar/` 의 페이지·훅. 명시적 "다시 조회" 동작(버튼 등) 추가, 실패 후 재시도 경로 확인·보완.
- 비범위: 백엔드 API 변경, 검색 조건 필드 추가, 다른 영업 화면, 달력/타임라인 레이아웃 변경.

## 완료 기준
### 구현
- [x] 영업 종합캘린더 화면에 현재 조건으로 재조회하는 UI(예: 새로고침/재조회 버튼)가 있고, 클릭 시 `useSalesCalendarData.reload()`로 서버를 다시 호출한다.
- [x] 재조회 중에는 버튼이 비활성화되어 중복 요청이 없고, 완료 후 이벤트·요약이 응답으로 갱신된다.
- [x] 재조회는 기존 `lastRequested` 조건(기간·필터·키워드)을 유지하며, 탭 전환(view)은 여전히 재조회하지 않는다.
- [ ] 조회 실패(검증 오류/서버 오류) 후에도 같은 화면에서 다시 조회할 수 있다(오류 메시지 유지 + 재시도 가능).
- [x] 재조회 성공 시 선택된 상세 패널·달력 기준 날짜 동작이 기존 `load` 규칙(선택 해제 등)과 일치한다.
### 검증
- [ ] `frontend/tests/sales-calendar-page.test.tsx`에 재조회 호출·비활성화·실패 후 재시도 테스트를 추가하고 관련 sales-calendar 테스트가 통과한다(전체 CI는 기본 기준이 아님).

## 제약 / 가정
- 이슈 본문이 한 줄이라 "다시 조회"를 "동일 조건 재조회 수단 제공(및 실패 후 재시도)"로 해석한다(가정).
- 기존 `reload`가 훅에 있으나 페이지에서는 `PageLoadBoundary.onRetry`(최초 네트워크 오류)에서만 쓰인다(`SalesCalendarPage.tsx:71`).
- 재조회 시 `load`가 `setSelected(null)`로 상세를 닫는 기존 동작은 유지한다.

## 영향 범위(근거)
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx` — 헤더/검색/탭 영역 UI.
- `frontend/src/pages/sales/calendar/hooks/useSalesCalendarData.ts` — `reload`, `load`(검증 실패 시 loading 미설정 등).
- `frontend/tests/sales-calendar-page.test.tsx`.

## 미결정 사항
- 정확한 증상(버튼 부재인지, 특정 상황에서 조회가 막히는지)이 이슈에 없다. 위 해석으로 진행하되 구현 시 `PageSearchArea` 조회 버튼이 동일 조건에서 실제로 재호출하는지 먼저 확인한다.
- 버튼 위치/문구(가정: 요약 카드 위 또는 탭 우측의 "새로고침" 아이콘 버튼).
