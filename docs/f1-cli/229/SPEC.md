# SPEC — #229 그룹웨어 > 커뮤니티 > 자료실 상단 메시지 여백 축소

## 목표
자료실 화면에서 검색 영역과 탐색기(그리드) 사이에 표시되는 안내/알림 메시지 주변의 불필요한 여백을 줄여, 하단 파일 목록이 더 많이 보이게 한다.

## 범위
- `frontend/src/pages/groupware/community/archive/ArchiveBoardPage.tsx`의 알림 영역 레이아웃(여백)만 조정한다.
  - 오류/권한 알림 래퍼(`px: 2, pt: hasNotice ? 2 : 0, gap: 1`)
  - "조건에 맞는 파일이 없습니다." Alert 래퍼(`px: 2, pb: 2`)
  - "요청 처리 중입니다." Alert 래퍼(`px: 2, pb: 2`)
  - 탐색기 컨테이너 `archive-grid-container`(`pt: 2, pb: 2`)의 상단 여백

## 비범위
- 메시지 문구·표시 조건·권한 로직 변경
- PageHeader / PageSearchArea 공용 컴포넌트 변경(다른 화면에 영향)
- 다른 메뉴 화면의 여백

## 완료 기준
- [x] 알림이 없을 때 검색 영역과 탐색기 사이의 불필요한 세로 여백이 줄어든다(탐색기 컨테이너 상단 여백 축소).
- [x] 오류/권한 알림이 표시될 때 알림 래퍼의 상하 여백이 현재보다 작아진다(예: `pt` 2→1).
- [x] "조건에 맞는 파일이 없습니다."·"요청 처리 중입니다." 안내의 하단 여백이 축소되어(예: `pb` 2→1) 목록 영역이 늘어난다.
- [x] 메시지 문구, 표시 조건, `data-testid="archive-grid-container"` 등 기존 동작·식별자는 유지된다.
- [x] 공용 컴포넌트(PageHeader, PageSearchArea)는 수정하지 않는다.

## 제약/가정
- "상단 메시지"는 ArchiveBoardPage의 Alert 안내 영역이라고 가정한다(이슈에 스크린샷 없음). 가능하면 PageHeader description은 건드리지 않는다.
- 정확한 px 값은 구현자가 기존 화면 톤에 맞춰 결정(가정: 16px→8px 수준).
- `frontend/tests/archive-page.test.tsx`, `archive-grid-style.test.tsx`가 컨테이너 스타일을 단언하면 값 변경에 맞춰 갱신이 필요할 수 있다.

## 근거(영향 범위)
- ArchiveBoardPage.tsx:579-587 알림 래퍼, :639-654 안내 Alert 래퍼, :656-668 그리드 컨테이너 여백.
- ArchiveBoardPage.tsx:460 주석에 기존에 비슷한 빈 여백 방지 처리(`hasNotice`)가 있어 같은 방식으로 확장한다.

## 미결정 사항
- 없음(위 가정으로 진행). 구체적 문제 위치가 PageHeader 설명 영역이라면 재확인 필요.
