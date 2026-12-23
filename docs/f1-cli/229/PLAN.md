# PLAN — #229

- [x] ArchiveBoardPage.tsx 알림 래퍼의 `pt: hasNotice ? 2 : 0`를 `1`로 줄인다.
- [x] "조건에 맞는 파일이 없습니다."와 "요청 처리 중입니다." 래퍼의 `pb: 2`를 `pt: 1, pb: 1`로 줄인다.
- [x] `archive-grid-container`의 `pt: 2`를 `pt: 1`로 줄인다.
- [x] 기존 테스트(`archive-page.test.tsx`, `archive-grid-style.test.tsx`)가 여백 값을 단언하지 않음을 확인했다(갱신 불필요).
