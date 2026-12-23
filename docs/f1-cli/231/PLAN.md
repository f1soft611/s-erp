# PLAN — #231 자료실 상단 메시지 하단 공간 축소

- [x] 1. `ArchiveBoardPage.tsx` 의 메시지 래퍼(585행)·탐색기 컨테이너(640행)·상위 레이아웃에서 메시지 아래 간격을 만드는 여백을 모두 찾아 중복 요소를 특정한다.
  - 참고: 같은 파일 585~653행, `shared/components/PageMessageArea.tsx`(`pageSpacing` 여백 규칙), `SalesOrderCreatePage.tsx`(`px/pt/pb: 2`, `gap: 2`).
- [x] 2. (소스 변경 불필요: 이미 16px 한 번 구조) 메시지가 있을 때 메시지 아래 → 탐색기 위 간격이 16px 한 번만 되도록 `sx` 여백을 정리한다. 위·좌·우 16px 은 유지한다.
  - 참고: 같은 파일의 기존 `sx` spacing 단위 방식(`px: 2`, `pt: 2`). 새 CSS·임의 px 금지.
- [x] 3. 메시지가 없을 때(`hasNotice` false) 검색 영역과 탐색기 사이 간격이 변경 전과 같은지 코드상 확인하고 필요하면 맞춘다.
  - 참고: 같은 파일 465~469행 `hasNotice` 주석 의도.
- [x] 4. `archive-page.test.tsx` 의 메시지 영역 여백 테스트(342~355행)를 새 여백 구조에 맞게 갱신하고, 메시지 없음 상태의 여백 검사를 추가한다.
  - 참고: 같은 테스트 파일의 `getComputedStyle` + `data-testid` 방식, `renderArchive()` 헬퍼.
- [x] 5. `data-testid` 와 `PageMessageSlot` 사용이 그대로인지, 다른 archive 테스트가 기대하는 구조가 깨지지 않았는지 코드로 점검한다.
  - 참고: `frontend/tests/archive-page.test.tsx` 전체(336, 556행 등 `archive-grid-container` 참조).
