# BRAINSTORM — #231 자료실 상단 메시지 하단 공간 축소

## 프로젝트 규칙 요약
- 출처: `frontend/AGENTS.md` (루트 CLAUDE.md 는 없고 AGENTS.md 만 존재).
- 변경 범위는 `frontend/src` 와 관련 설정으로 제한하고, 불필요한 리팩터링은 하지 않는다. 기존 구조와 네이밍을 따른다.
- 상단 메시지는 한 번에 하나만 표시한다(`shared/components/PageMessageSlot.tsx`). 이 동작은 바꾸지 않는다.
- 모든 화면의 상단 메시지 영역은 메시지 종류와 관계없이 같은 외부 여백을 쓴다. 메시지 종류에 따라 패딩을 바꾸거나 래퍼에 추가 패딩을 넣지 않는다.
- 일반 본문 여백은 좌우·상단·하단 `2`(16px)이고, 메시지와 다음 영역 사이 간격은 `gap: 2`(16px)다. 기준 화면은 수주등록 `SalesOrderCreatePage`다.
- 메시지 여백은 375/768/1280px 에서 실제 브라우저로 확인한다. 변경 후 결과 문서와 스크린샷이 필요하다.
- 검증 명령은 `npm run test`, `npm run build`, `npm run ci:rules` 이다.

## 이슈 이해
- 자료실(그룹웨어 > 커뮤니티 > 자료실)에서 상단 안내 메시지("조건에 맞는 파일이 없습니다.") 아래 공백이 커서 탐색기(폴더 트리와 파일 목록)가 아래로 밀린다. 그 결과 목록 내용이 많이 안 보인다.
- 첨부 스크린샷 기준 Alert 높이는 약 48px 이고, Alert 하단에서 탐색기 상단 테두리까지 약 33px 이다.
- 원인으로 보이는 코드는 `frontend/src/pages/groupware/community/archive/ArchiveBoardPage.tsx` 의 두 곳이다.
  - 메시지 래퍼(585행): `sx={{ px: 2, pt: hasNotice ? 2 : 0 }}`
  - 탐색기 컨테이너 `archive-grid-container`(640~652행): `pt: 2`
  - 메시지 뒤 간격이 탐색기의 `pt: 2` 와 다른 요소의 여백으로 겹쳐 약 32px 로 보인다. 정확한 구성은 구현 단계에서 브라우저 치수로 확인해야 한다.
- 기존 테스트 `frontend/tests/archive-page.test.tsx` 347~355행은 메시지 영역의 paddingTop/Left/Right 가 16px 이고, paddingBottom 은 16px 이 아니며, 탐색기 paddingTop 이 16px 이어야 한다고 이미 고정해 두었다. 즉 의도한 설계는 "메시지 아래 간격은 16px 한 번만"이다. 현재 화면은 이 의도보다 간격이 크다.

## 목표와 비목표
- 목표
  - 상단 메시지가 보일 때 메시지와 탐색기 사이 간격을 프로젝트 표준(16px 한 번)으로 줄여 목록 표시 영역을 늘린다.
  - 모든 메시지 종류(오류·경고·처리 중·빈 목록 안내)에서 같은 여백을 유지한다.
  - 375/768/1280px 에서 확인한다.
- 비목표
  - `PageMessageSlot` 의 우선순위 로직, 메시지 문구, 검색 영역(`PageSearchArea`)은 바꾸지 않는다.
  - 공통 `PageMessageArea` 나 다른 화면의 여백은 바꾸지 않는다.
  - 폴더 트리·그리드 내부 레이아웃은 바꾸지 않는다.

## 가정
- 공백을 줄이는 대상은 메시지가 있을 때의 하단 간격이다. 메시지가 없을 때의 레이아웃은 현재와 같게 유지한다.
- 목표 간격은 문서 규칙에 따라 메시지와 탐색기 사이 16px(`gap: 2`)이다. 이슈에 별도 수치가 없어 이 값을 따른다.
- 메시지 상단 여백 16px 과 좌우 16px 은 유지한다(기존 테스트와 규칙에 맞음).
- 수정은 프런트엔드 `ArchiveBoardPage.tsx` 안에서 끝나며 백엔드 변경은 없다.
- 정확한 원인(여백이 어디에서 겹치는지)은 구현 단계에서 확인한다. 이 단계는 코드를 실행하지 않는다.
- 사용자에게 물어볼 핵심 질문은 없다. 규칙 문서와 기존 테스트가 목표 값을 정해 준다.

## 접근 방식
- 단일안: 메시지 래퍼와 탐색기 컨테이너 사이의 중복 여백을 제거해 간격이 16px 한 번만 남게 한다. 필요하면 AGENTS.md 의 "메시지와 다음 영역 `gap: 2`" 에 맞춰 두 영역을 한 레이아웃으로 묶는다.
- 대안으로 `PageMessageArea` 의 `pageSpacing` 옵션을 쓰는 방법이 있다. 이 화면은 `PageMessageSlot` 에 `Alert` 을 직접 넘기고 있어 구조를 크게 바꿔야 하므로 채택하지 않는다.
- 이유: 기존 테스트가 이미 목표 간격(16px 한 번)을 규정하고 있어 대안을 고를 필요가 없다.

## 참고 구현
- 가장 비슷한 파일: `frontend/src/pages/groupware/community/archive/ArchiveBoardPage.tsx` 585~652행(같은 화면의 메시지 영역과 탐색기 컨테이너).
- 간격 기준 화면: `frontend/src/pages/sales/order/create/SalesOrderCreatePage.tsx`. 메시지와 다음 영역 `gap: 2`, 본문 `px/pt/pb: 2`.
- 공통 컴포넌트: `shared/components/PageMessageSlot.tsx`(그대로 사용), `shared/components/PageMessageArea.tsx`(`pageSpacing` 간격 규칙 참고).
- 스타일 방식: MUI `sx` 와 spacing 단위(`px: 2`, `pt: 2`)를 쓴다. 새 CSS 파일이나 임의 px 값은 만들지 않는다.
- 이름 규칙: 기존 `data-testid` (`archive-message-area`, `archive-grid-container`, `archive-explorer`)를 유지한다.
- 테스트: `frontend/tests/archive-page.test.tsx` 의 "메시지 영역 여백" 테스트(342~355행)를 갱신한다. `getComputedStyle` 로 padding 값을 검사하는 기존 방식을 따르고, 메시지가 없을 때의 여백도 함께 검사한다.

## 사용자 답변
- 없음(질문 라운드 1/5 에서 질문하지 않음).

BRAINSTORM: DONE
