# PLAN — #205 영업 종합캘린더 다시 조회

- [x] `SalesCalendarPage.tsx`에서 기준 화면(출하계획현황)의 조회 버튼 배치를 확인한다.
- [x] 탭 행 옆에 "조회" 버튼(MUI Button/IconButton, aria-label "다시 조회")을 추가하고 `data.loading` 동안 disabled 처리한다.
- [x] 클릭 핸들러는 `onDefaultSearch`와 동일하게 `runSearch({ ...searchValuesToFilters(detailValues), keyword: keyword.trim() })`를 호출한다(기간 검증 실패 시 기존 오류 메시지 사용).
- [x] 좁은 화면에서 탭과 버튼이 겹치지 않도록 flex wrap/정렬을 조정한다.
- [x] `frontend/tests/sales-calendar-page.test.tsx`에 테스트 추가: 버튼 노출, 클릭 시 API 재호출 및 현재 키워드 반영, 조회 중 비활성, 실패 시 메시지·데이터 유지.
- [x] `cd frontend && npm run test:ci -- --changed origin/socra710`, `npm run typecheck`, `npm run build` 통과 확인. F1 `tests.json`은 `PASSED` 및 639/639 테스트를 기록하며 GitHub frontend-rules 체크도 통과했다.
- [x] 375/768/1280px 브라우저 확인(포트 4173, strictPort) 후 서버 종료. 세 너비 모두 `pageErrors: 0`, `eventCalls: 9`; 브라우저 증거는 `docs/result/20261220/sales-calendar-requery/`에 저장.
- [x] 결과 문서를 `docs/result/` 아래 규칙에 맞춰 작성한다.
