# SPEC — #209 영업 종합캘린더 다시 조회 기능 보완

## 목표
영업 종합캘린더에서 현재 조회 조건(기간·필터·키워드)을 유지한 채 기존 조회 API를 다시 호출하는 "다시 조회" 버튼을 제공한다. 조회 중에는 중복 요청을 막고 진행 상태를 표시한다.

## 범위
- `SalesCalendarPage.tsx`에 명확한 라벨("다시 조회")의 버튼 추가(접근 가능한 이름 포함).
- `useSalesCalendarData.reload`(이미 존재, `lastRequested` 재사용)를 버튼에 연결하고, 조회 중 중복 호출 방지(가드) 추가.
- 조회 중 버튼 비활성화 + 진행 표시(예: 버튼 라벨/스피너, aria-busy).
- 프론트엔드 테스트 추가(`frontend/tests/sales-calendar-page.test.tsx` 등).

## 비범위
- 백엔드/API 변경, 신규 엔드포인트, 자동 주기 갱신.
- 검색 영역(PageSearchArea) 공용 컴포넌트 수정.
- 타 화면의 새로고침.

## 완료 기준
- [x] 캘린더 화면에 "다시 조회" 버튼이 보인다(탭 view 무관하게 노출).
- [x] 클릭 시 `fetchSalesCalendarEvents`가 직전에 조회한 필터(기간·필터·키워드)와 동일한 인자로 다시 1회 호출된다.
- [x] 재조회 후에도 검색 영역 값, 현재 탭(view), 달력이 보던 날짜가 유지된다.
- [x] 조회 중에는 버튼이 비활성화되고 진행 상태가 표시되며, 조회 중 추가 클릭/호출은 API를 더 호출하지 않는다.
- [x] 조회 완료(성공/실패) 후 버튼이 다시 활성화되고, 실패 시 기존 오류 메시지 영역에 표시된다.
- [x] 위 동작을 검증하는 vitest 테스트가 추가되고 기존 sales-calendar 테스트가 통과한다.

## 제약/가정
- 근거: `useSalesCalendarData.ts`의 `reload = load(lastRequested.current)`가 이미 있으나 PageLoadBoundary `onRetry`(첫 로드 오류)에서만 쓰이고 일반 UI 버튼이 없다. `load`는 중복 요청을 막지 않고 최신 요청만 반영(requestId)한다.
- 가정: 버튼 위치는 요약 카드/탭 영역 근처(탭 오른쪽 또는 메시지 슬롯 아래). 정확한 배치는 구현자가 기존 디자인 톤에 맞춰 결정.
- 가정: 재조회 성공 시 기존 `load` 동작대로 상세 선택(`selected`)은 해제된다(기존 search와 동일).
- 가정: 중복 방지는 `loading` 상태와 별도로 ref 기반 in-flight 가드(동기 연속 클릭 대비)를 reload에만 적용한다. 검색/이동은 기존처럼 최신 요청 우선.
- 테스트 안내 문서는 저장소 루트 README 외 별도 없음(명령 실행 안 함); 테스트는 `frontend/tests/`의 vitest 관례를 따른다.

## 영향 범위
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx`
- `frontend/src/pages/sales/calendar/hooks/useSalesCalendarData.ts`
- `frontend/tests/sales-calendar-page.test.tsx` (PageSearchArea는 테스트에서 모킹됨)

## 미결정 사항
- 없음(배치/라벨은 위 가정으로 진행).
