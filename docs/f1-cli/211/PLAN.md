# PLAN — #211 영업 종합 캘린더 재조회

- [x] `SalesCalendarPage.tsx`: `Tabs` 줄을 flex 컨테이너로 감싸 우측에 `Button`(Refresh 아이콘, "새로고침", `disabled={data.loading}`, `onClick={() => void data.reload()}`) 추가
- [x] 키워드/검색 입력 상태를 건드리지 않고 `data.reload()`만 호출하는지 확인(마지막 적용 조건 사용)
- [x] `frontend/tests/sales-calendar-page.test.tsx`: 새로고침 클릭 시 직전과 동일한 필터로 `fetchSalesCalendarEvents` 재호출 + 새 응답 반영 테스트
- [x] 테스트: 조회 중 버튼 disabled, 재조회 실패 시 오류 메시지 표시
- [x] 테스트: 보기 탭(타임라인 등)이 재조회 후 유지됨
- [ ] 기존 `sales-calendar-*` 테스트 전체 및 타입체크 통과 확인 (검증 단계에서 확인; 이 항목은 구현자가 체크하지 않음)
