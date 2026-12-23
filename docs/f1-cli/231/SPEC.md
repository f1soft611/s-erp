# SPEC — #231 자료실 상단 메시지 하단 공간 축소

## 목표
자료실 화면에서 상단 메시지(예: "조건에 맞는 파일이 없습니다.")가 보일 때 메시지 아래 공백을 프로젝트 표준(메시지와 다음 영역 사이 16px, `gap: 2`)으로 줄여 탐색기(폴더 트리·파일 목록)가 더 많이 보이게 한다.

## 범위
- `frontend/src/pages/groupware/community/archive/ArchiveBoardPage.tsx` 의 메시지 래퍼(`data-testid="archive-message-area"`)와 탐색기 컨테이너(`archive-grid-container`) 사이 여백 정리.
- 위 변경에 맞춘 `frontend/tests/archive-page.test.tsx` 의 메시지 영역 여백 테스트 갱신.

## 비범위
- `PageMessageSlot` 우선순위 로직, 메시지 문구·종류, `PageSearchArea`, `PageMessageArea` 등 공통 컴포넌트.
- 다른 화면의 메시지 여백, 폴더 트리·그리드 내부 레이아웃, 백엔드.

## 완료 기준
- [x] 상단 메시지가 표시될 때 메시지 아래 끝에서 탐색기(`archive-explorer`) 위 테두리까지 간격이 16px 한 번만 남는다(중복 여백 없음). (현재 코드 확인: 래퍼 `pb` 없음 + 컨테이너 `pt: 2` 뿐. 스크린샷의 약 33px 는 재현되지 않아 이미 정리된 상태로 판단. 추가 정적 확인: `PageSearchArea` 루트는 `py: 1.25` + 하단 border 뿐이고 메시지 위쪽에만 영향, `PageLoadBoundary` 는 정상 상태에서 래퍼 없이 자식을 그대로 렌더링하며, 테마·`MuiAlert` 전역 margin 오버라이드 없음. 간격을 더하는 요소는 발견되지 않음. 실제 브라우저 치수 측정은 이 환경에서 수행하지 못해 미확인)
- [x] 메시지 영역의 위·좌·우 여백 16px 은 유지된다.
- [x] 오류·경고·처리 중·빈 목록 안내 등 모든 메시지 종류가 같은 여백을 쓴다(단일 래퍼 + `PageMessageSlot`).
- [x] 메시지가 없을 때의 검색 영역과 탐색기 사이 간격은 변경 전과 같다.
- [x] `data-testid` (`archive-message-area`, `archive-grid-container`, `archive-explorer`)와 `PageMessageSlot` 사용 방식이 유지된다.
- [x] `archive-page.test.tsx` 의 메시지 여백 테스트가 새 여백 구조에 맞게 갱신되고, 메시지 없음 상태의 여백도 검사한다.

## 제약/가정
- 목표 간격 16px 은 `frontend/AGENTS.md`(메시지와 다음 영역 `gap: 2`, 본문 `px/pt/pb: 2`, 기준 화면 `SalesOrderCreatePage`)에서 가져온 값이다. 이슈에 별도 수치는 없다.
- MUI `sx` 와 spacing 단위만 사용하고 임의 px 값이나 새 CSS 는 만들지 않는다.
- 이슈 스크린샷상 메시지 아래 간격은 약 33px 로, 기존 테스트가 전제한 "탐색기 `pt: 2` 만 담당(16px)"보다 크다. 래퍼 `pt: hasNotice ? 2 : 0`(585행)과 컨테이너 `pt: 2`(647행) 외에 어디서 16px 가 더해지는지는 코드만으로 확정하지 못했다. 구현 시 해당 요소의 실제 여백을 확인해 중복분을 제거한다(Alert 자체 margin, 상위 레이아웃 gap 등 포함).
- 메시지 상단 여백이 시각적으로 어긋나 보이는 경우에도 이번 변경은 "하단 공간 축소"에 한정한다.

## 근거가 있는 영향 범위
- `ArchiveBoardPage.tsx` 585행 메시지 래퍼 `sx={{ px: 2, pt: hasNotice ? 2 : 0 }}`, 640~653행 컨테이너 `pt: 2, pb: 2`, 466~469행 `hasNotice`.
- `frontend/tests/archive-page.test.tsx` 342~355행(메시지 영역 여백 검증), 336~340행(flex 컬럼 검증, 영향 없음 확인).
- `frontend/src/shared/components/PageMessageSlot.tsx`, `PageMessageArea.tsx` 는 읽기 전용 참고이며 수정하지 않는다.

## 미결정 사항
- 없음. 중복 여백의 정확한 출처는 구현 단계에서 확인하는 항목으로 위 가정에 기록했다.
