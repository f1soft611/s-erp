# PLAN — #209

- [x] `useSalesCalendarData.ts`: reload에 in-flight ref 가드 추가(진행 중이면 무시), 완료/실패 시 해제
- [x] `SalesCalendarPage.tsx`: "다시 조회" 버튼 추가(`onClick={() => void data.reload()}`, `disabled={data.loading}`)
- [x] 조회 중 진행 표시(스피너 또는 "조회 중..." 라벨, `aria-busy`) 추가
- [x] 테스트: 클릭 시 직전 필터(키워드·기간 포함)로 `fetchSalesCalendarEvents` 재호출 확인
- [x] 테스트: 검색 영역 값/현재 탭 유지 확인
- [x] 테스트: 미해결 promise로 조회 중 버튼 비활성화·진행 표시·중복 클릭 시 호출 1회 확인
- [x] 테스트: 재조회 실패 시 오류 메시지 표시 및 버튼 재활성화 확인
- [ ] 기존 sales-calendar 프론트엔드 테스트 전체 및 타입체크/린트 통과 확인(구현 세션에서는 실행하지 않았고, F1 검증 단계에서 typecheck/test/build가 PASSED로 확인됨)
