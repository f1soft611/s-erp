# PLAN — #229

- [ ] ArchiveBoardPage.tsx 알림 래퍼의 `pt: hasNotice ? 2 : 0`를 더 작은 값(예: 1)으로 줄인다.
- [ ] "조건에 맞는 파일이 없습니다."와 "요청 처리 중입니다." 래퍼의 `pb: 2`를 줄인다(예: 1).
- [ ] `archive-grid-container`의 `pt: 2`를 줄이거나, 위쪽에 알림이 없을 때 0에 가깝게 조정한다.
- [ ] 기존 테스트(`archive-page.test.tsx`, `archive-grid-style.test.tsx`)가 여백 값을 단언하는지 확인하고 필요하면 기대값을 갱신한다.
