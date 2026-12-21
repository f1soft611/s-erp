# SPEC — 영업 종합캘린더 검색 결과 없음 안내 (#215)

READINESS: READY

## 목표
영업 종합캘린더에서 조회가 정상 완료됐고 일정이 0건이면, 달력/업체별 타임라인/품목별 타임라인 모두에 "조회된 일정이 없습니다" 안내를 표시해 조회가 정상 종료됐음을 알 수 있게 한다.

## 범위
- 프런트엔드 `frontend/src/pages/sales/calendar/` 한정.
- 세 보기 공통의 빈 상태 안내 표시 조건·문구·위치.
- 프런트 테스트 추가(`frontend/tests/`).

## 비범위
- 백엔드/API 변경, 요약 카드 변경, 상세 오버레이 변경.
- 조회 결과 건수 메시지 추가(기존 테스트 "does not show a result-count message after a search" 유지).
- 빈 상태 일러스트, 필터 초기화 버튼 등 부가 기능.

## 완료 기준
- [ ] 조회 성공 후 `events.length === 0`이면 달력 보기에서 "조회된 일정이 없습니다"가 표시된다.
- [ ] 같은 조건에서 업체별 타임라인, 품목별 타임라인 보기에서도 동일 문구가 표시된다.
- [ ] 조회 중(`loading`)에는 안내가 표시되지 않는다(첫 조회 전 포함).
- [ ] 오류 상태(`error` 존재 또는 첫 조회 네트워크 실패 화면)에서는 안내가 표시되지 않는다.
- [ ] 이후 재조회로 일정이 1건 이상이 되면 안내가 사라지고 실제 일정이 표시된다.
- [ ] 일정이 있는 경우 안내가 표시되지 않으며 기존 테스트가 모두 통과한다.
- [ ] 탭 전환은 재조회하지 않고(기존 동작 유지) 빈 상태 안내는 현재 보기에 맞게 유지된다.
- [ ] 신규/수정 테스트와 `npm run lint`, `npm run build`, `npm test`(frontend)가 통과한다.

## 제약/가정
- 빈 상태 조건: `data.loaded && !data.loading && !data.error && data.events.length === 0`. `loaded`는 훅에 이미 존재(조회 성공 시 true).
- 조회 실패 시 훅은 이전 events를 유지하고 error를 설정하므로, 실패 후 이전 결과가 0건이어도 `error`가 있는 동안 안내는 숨긴다. 오류 닫기(`setError('')`) 후에는 이전 성공 결과가 0건이면 안내가 다시 보일 수 있음 — 마지막 성공 조회가 0건이므로 허용(가정).
- 달력 컴포넌트(FullCalendar)는 빈 데이터여도 그리드를 유지하고, 안내는 그 위에 얹거나 그리드 위/아래에 배치한다(가정: 본문 영역 상단의 공통 안내 블록).
- 한국어 문구는 정확히 "조회된 일정이 없습니다".
- 스타일은 기존 MUI 컴포넌트(`Typography`/`Box`) 사용, 새 의존성 없음.

## 근거가 있는 영향 범위
- `frontend/src/pages/sales/calendar/SalesCalendarPage.tsx:58-67` — 세 보기를 렌더하는 `body`; 공통 빈 상태 삽입 지점.
- `frontend/src/pages/sales/calendar/hooks/useSalesCalendarData.ts` — `loaded/loading/error/events` 상태 제공(변경 불필요 예상).
- 기존 테스트: `frontend/tests/sales-calendar-page.test.tsx`(result(0) 케이스 이미 존재, 108~118행 부근), 각 view 테스트.
- 신규 컴포넌트 후보: `components/SalesCalendarEmptyNotice.tsx`.

## 미결정 사항
- 안내를 그리드 위에 배너로 둘지 그리드 위 오버레이로 둘지: 구현자 재량(기본: 본문 상단 배너, 그리드는 유지).
