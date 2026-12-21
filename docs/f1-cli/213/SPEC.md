# SPEC — 영업 종합캘린더 재조회 기능 (#213)

READINESS: READY

## 목표
영업 종합캘린더 화면에서 사용자가 현재 조회 조건으로 데이터를 다시 조회할 수 있는 눈에 보이는 "재조회" 수단을 제공한다.

## 배경/근거
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx`는 `PageSearchArea`를 쓴다. 이 공용 컴포넌트(`frontend/src/shared/components/PageSearchArea.tsx`)의 "조회" 버튼은 상세 검색 패널(1174~1198줄)을 열어야만 보인다. 기본 행에는 빠른 검색 입력(Enter 키로만 `onDefaultSearch`)과 상세 검색 토글만 있다. 그래서 사용자는 "다시 조회할 버튼이 없다"고 느낀다.
- `useSalesCalendarData`는 이미 `reload()`(마지막 요청 조건으로 재조회)를 제공한다. 현재 이 함수는 초기 로드 실패 시의 `PageLoadBoundary` 재시도에서만 쓰인다(`SalesCalendarPage.tsx:71`).
- 서버 호출은 `fetchSalesCalendarEvents`이고, 최신 요청만 반영하는 `requestId` 방어가 이미 있다.

## 범위
- 종합캘린더 페이지 본문(탭 행 우측 등 상시 노출 위치)에 "재조회" 버튼을 추가한다.
- 버튼은 `data.reload()`를 호출해 마지막으로 조회한 조건(기간·상세 조건·키워드)으로 서버를 다시 조회한다.
- 조회 중에는 버튼을 비활성화하거나 진행 표시를 하고 중복 요청을 막는다.
- 재조회 성공 시 목록·요약 카드가 갱신되고, 실패 시 기존 오류 메시지 영역에 메시지를 표시한다.
- 달력 보기 날짜/보기 방식(`calendarFocus`)은 유지한다.

## 비범위
- 공용 `PageSearchArea` 변경(다른 화면에 영향). 필요하면 별도 이슈.
- 서버/API 변경, 조회 조건 필드 추가, 자동 새로고침(폴링).
- 다른 영업 화면의 재조회 버튼.

## 완료 기준
- [x] 종합캘린더 화면에 상세 검색 패널을 열지 않아도 보이는 "재조회" 버튼이 있다(달력/업체별/품목별 타임라인 탭 모두에서 보임). — 테스트 'shows the reload button on every tab'
- [x] 버튼 클릭 시 `fetchSalesCalendarEvents`가 마지막으로 조회한 조건과 동일한 필터로 1회 호출된다. — 테스트 're-queries with the last applied conditions…'
- [x] 재조회 응답으로 이벤트 목록과 요약 카드가 갱신된다. — 같은 테스트(요약 3→9)
- [x] 조회 중에는 버튼이 비활성화되어 중복 호출이 발생하지 않는다. — 테스트 'disables the reload button while loading…'
- [x] 재조회 실패 시 오류 메시지가 표시되고, 이전 조회 결과·버튼은 계속 사용 가능하다. — 같은 테스트
- [x] 재조회 후 선택된 상세 오버레이는 기존 `load` 동작대로 닫힌다(기존 동작 유지). — `load`의 `setSelected(null)` 의존, 테스트 'closes an open detail overlay after the reload button re-queries' 추가
- [x] 입력만 하고 조회하지 않은 조건/키워드 초안은 재조회에 반영되지 않는다(마지막 적용 조건 기준). — 첫 테스트(keyword `''`)
- [x] `frontend/tests/sales-calendar-page.test.tsx`에 위 동작의 테스트가 추가되고 기존 종합캘린더 테스트가 통과한다. — 리뷰의 F1 검증(test 639건) PASSED 보고 기준

## 제약/가정
- 가정: "재조회"는 입력 중인 초안이 아니라 마지막 적용 조건으로 다시 조회하는 것이다. (초안 조건 조회는 기존 조회 버튼/Enter가 담당)
- 가정: 버튼 라벨은 "재조회", 접근성 이름 동일. MUI `Button`(또는 새로고침 아이콘 포함) 사용, 기존 UI 톤 유지.
- 가정: 프런트엔드 변경만으로 충분하다.

## 영향 범위
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx` (버튼 추가, `data.reload`/`data.loading` 연결)
- `frontend/tests/sales-calendar-page.test.tsx` (테스트 추가)
- 변경 없음 예상: `useSalesCalendarData.ts`(reload 기존 존재), 서비스/백엔드.

## 미결정 사항
- 버튼 정확한 위치(탭 행 우측 vs 요약 카드 위)와 아이콘 사용 여부 — 구현자가 기존 레이아웃에 맞춰 결정(탭 행 우측 권장).
- 재조회 시 입력 중인 초안을 반영해야 한다는 요구가 있다면 후속 확인 필요(현재는 비반영 가정).
