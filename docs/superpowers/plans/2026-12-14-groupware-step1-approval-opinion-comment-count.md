# 그룹웨어 1단계: 결재 처리의견란 제거 + 댓글 수 표시 형식 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 문서작성 상세의 "처리 의견" 입력란을 제거하고(승인은 의견 없이 즉시 진행), 피드 반응 줄의 댓글 수를 영업 상세와 같은 `댓글 (N)` 형식·굵기·색으로 통일한다.

**Architecture:** 프론트엔드만 변경한다. 처리의견 `TextField`만 삭제하고 반려·보완요청 사유 팝업(필수 입력)은 그대로 둔다. 댓글 수는 공통 `FeedReactionBar`의 한 줄을 바꾸므로 공지사항·협업공간·문서작성이 함께 바뀐다. 백엔드 API는 `actionComment`가 선택값이라 변경 없음.

**Tech Stack:** React + TypeScript + MUI, Vitest(jsdom), `scripts/test-frontend.sh`, `scripts/build-frontend.sh --rules`

**Spec:** `docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md` §4.1

## Global Constraints

- 변경 범위는 `frontend/src`와 `frontend/tests`, 문서만. 백엔드·DB 변경 금지.
- 성공 문구는 토스트(`showSuccess`), 실패는 화면/대화상자 안 `Alert`(frontend/AGENTS.md).
- 브라우저 기본 `alert/confirm/prompt` 금지. 모달은 `CommonDialog`.
- 빌드·테스트는 `scripts/`로 실행(`cd` 대신 절대경로), 20줄 넘는 스크립트는 파일로.
- 반려·보완요청 사유 필수 검증 문구 `반려 또는 보완요청 사유를 입력해 주세요.`와 대화상자 동작은 그대로 유지.
- 문서는 `docs/directions|plan|spec|result/20261214` 규칙(`YYYYMMDD_NNN_제목_문서유형.md`, 결과 폴더는 영문 소문자·하이픈 slug)을 따르고, 단계 종료 시 `PROGRESS.md` 갱신. 커밋은 사용자가 요청할 때만.

## Review Focus

- 승인 직후 서버 오류: 의견란이 사라져도 상세 패널의 `actionError` 경고가 계속 보여야 한다(Task 1 테스트).
- 승인 시 이전에 열었다 닫은 반려 사유 값이 남아 `APPROVED`와 함께 전송되면 안 된다(승인은 항상 `actionComment` 없음, Task 1 테스트).
- 댓글 0건/매우 큰 수에서도 `댓글 (0)`, `댓글 (1234)`로 표시되고 줄바꿈 레이아웃이 깨지지 않아야 한다(Task 2 테스트).
- 공지사항·협업공간 피드의 같은 표시 문구가 모두 갱신되어야 하며 이전 `댓글 N` 문구가 남으면 안 된다(Task 2 회귀).
- 좁은 화면(375px)에서 반응 줄이 겹치거나 잘리지 않아야 한다(Task 3 브라우저 확인).

---

### Task 1: 처리 의견 입력란 제거

**Files:**
- Modify: `frontend/src/pages/groupware/documents/write/components/DocumentApprovalDetailFeed.tsx` (`handleAction` ~787-824, 상세 패널 하단 블록 ~2101-2118)
- Test: `frontend/tests/document-write-page/document-write-page.part3.test.tsx` (~1068, ~1164-1228 두 테스트)

**Interfaces:**
- Consumes: `processDocumentApprovalAction(id, { action, actionComment?: string })`(변경 없음), 반려·보완요청 대화상자(`reasonAction`, `actionComment` 상태 — 대화상자 전용으로 유지).
- Produces: 승인(`APPROVED`) 호출은 `{ action: 'APPROVED' }`만 전달(`actionComment` 없음). 상세 패널(`!isFeedPresentation && canProcess`)에서 `처리 의견` 텍스트박스가 존재하지 않는다.

- [ ] **Step 1: 테스트를 새 동작으로 바꾼다 (실패해야 함)**
  - ~1066-1069 테스트: `expect(await screen.findByRole('textbox', { name: '처리 의견' })).toBeInTheDocument()` → `expect(screen.queryByRole('textbox', { name: '처리 의견' })).not.toBeInTheDocument()`로 교체(툴바 승인 버튼 부재·메뉴 순서 단언은 유지).
  - 테스트명 `submits a detail approval directly with its optional opinion` → `submits a detail approval directly without an opinion field`. `fireEvent.change(…'처리 의견'…)` 블록 삭제, 마지막 호출 단언을 `toHaveBeenCalledWith(1, { action: 'APPROVED' })`로 변경.
  - 신규 테스트 `does not send a stale rejection reason with a later approval`: 반려 대화상자를 열어 `처리 사유`에 값을 입력하고 `닫기` → 메뉴 `승인` 클릭 → `processDocumentApprovalAction`이 `{ action: 'APPROVED' }`로만 호출됨을 단언.
  - 신규 테스트 `shows the approval failure in the detail panel without an opinion field`: `processDocumentApprovalAction.mockRejectedValueOnce(new Error('결재 처리 실패'))` 후 메뉴 `승인` 클릭 → `await screen.findByRole('alert')`가 `결재 처리 실패` 텍스트를 포함.

- [ ] **Step 2: 실패 확인**
  Run: `scripts/test-frontend.sh tests/document-write-page/document-write-page.part3.test.tsx`
  Expected: 위 3개 변경 테스트 FAIL(텍스트박스 존재 / `actionComment: '승인 의견'`), 나머지 PASS.

- [ ] **Step 3: 구현**
  - `handleAction`: `const comment = action === 'APPROVED' ? '' : actionComment.trim();`로 변경(승인은 잔여 값과 무관하게 의견 없음). 반려·보완요청 필수 검증과 이후 코드는 유지.
  - 상세 패널 하단 블록: `<TextField label="처리 의견" …/>` 제거. `Divider`, `actionError && !reasonAction` `Alert`, `isActing` 스피너는 유지.
  - 미사용이 된 import/상태가 있으면(린트 오류) 정리. `actionComment` 상태는 대화상자가 쓰므로 유지.

- [ ] **Step 4: 통과 확인**
  Run: `scripts/test-frontend.sh tests/document-write-page`
  Expected: 모두 PASS(승인 라인 표시의 `actionComment` 관련 part2 테스트 포함).

### Task 2: 댓글 수를 `댓글 (N)` 형식으로 통일

**Files:**
- Modify: `frontend/src/shared/components/feed/FeedReactionBar.tsx:99`
- Test: `frontend/tests/feed-components.test.tsx`(~433), `frontend/tests/feed-engagement-section.test.tsx`(~44), `frontend/tests/notice-page-local-updates.test.tsx`(~879, 964, 983, 1919, 1928), `frontend/tests/workspace-screen.test.tsx`(~341), `frontend/tests/document-write-page/document-write-page.part3.test.tsx`(~117, 134)

**Interfaces:**
- Consumes: `FeedReactionBarProps.commentCount: number`(변경 없음). 기준 스타일은 `OwnerCommentsSection.tsx:326-328`의 `Typography variant="subtitle2" sx={{ fontWeight: 700 }}`.
- Produces: 반응 줄 오른쪽 텍스트가 `댓글 ({commentCount})`, `subtitle2`·700·`color="text.primary"`. `data-testid="feed-reaction-bar"`와 위치는 그대로.

- [ ] **Step 1: 테스트 갱신 (실패해야 함)**
  - 위 파일의 `getByText('댓글 N')` 단언 중 **반응 줄 댓글 수**를 가리키는 것만 `댓글 (N)`으로 바꾼다. 댓글 본문(`이전 댓글 22`, `최신 댓글 1`)이나 `workspace-feed-data.test.ts`의 `categoryLabel: '댓글 2'`는 다른 데이터이므로 바꾸지 않는다(판단이 안 서면 실행 결과 실패 여부로 구분).
  - `feed-engagement-section.test.tsx`에 신규 테스트 `renders the comment count like the sales detail heading`: `commentCount: 0`과 `1234`로 렌더링해 `댓글 (0)`, `댓글 (1234)`가 보이고, 해당 요소가 `font-weight: 700`을 가짐을 `toHaveStyle({ fontWeight: '700' })`로 단언.

- [ ] **Step 2: 실패 확인**
  Run: `scripts/test-frontend.sh tests/feed-engagement-section.test.tsx tests/feed-components.test.tsx`
  Expected: 변경한 단언들 FAIL(`댓글 2` ≠ `댓글 (2)`).

- [ ] **Step 3: 구현**
  `FeedReactionBar.tsx`의 `<Typography variant="body2">댓글 {commentCount}</Typography>`를 `<Typography variant="subtitle2" color="text.primary" sx={{ fontWeight: 700 }}>{`댓글 (${commentCount})`}</Typography>`로 교체. 다른 요소 변경 없음.

- [ ] **Step 4: 통과 확인**
  Run: `scripts/test-frontend.sh tests/feed-engagement-section.test.tsx tests/feed-components.test.tsx tests/notice-page-local-updates.test.tsx tests/notice-page.test.tsx tests/workspace-screen.test.tsx tests/workspace-feed-post.test.tsx tests/document-write-page`
  Expected: 모두 PASS. 실패가 남으면 `댓글 N` 문구 단언 누락인지 확인해 같은 방식으로 갱신.

### Task 3: 빌드·규칙·브라우저 검증과 문서

**Files:**
- Create: `docs/directions/20261214/20261214_001_그룹웨어_결재의견_댓글표시_작업지시서.md`, `docs/plan/20261214/20261214_002_그룹웨어_결재의견_댓글표시_계획서.md`, `docs/spec/20261214/20261214_001_그룹웨어_결재의견_댓글표시_상세사양서.md`
- Create: `docs/result/20261214/groupware-approval-opinion-comment-count/`(결과서 + `screenshots/`)
- Modify: `PROGRESS.md`

**Interfaces:**
- Consumes: Task 1·2 결과.
- Produces: 결과서에 변경 요약, 검증 결과, 복사용 커밋 제목·내용(커밋은 만들지 않음).

- [ ] **Step 1: 빌드·규칙**
  Run: `scripts/build-frontend.sh --rules`
  Expected: `frontend build OK`, `ci:rules` 오류 0.

- [ ] **Step 2: 전체 관련 테스트**
  Run: `scripts/test-frontend.sh tests/document-write-page tests/feed-components.test.tsx tests/feed-engagement-section.test.tsx tests/notice-page.test.tsx tests/notice-page-local-updates.test.tsx tests/workspace-screen.test.tsx tests/workspace-feed-post.test.tsx tests/owner-comments-section.test.tsx`
  Expected: 모두 PASS. 전체 테스트(`scripts/test-frontend.sh`)는 실행 시간이 길어 별도로 시도하고 결과(또는 미실행)를 결과서에 그대로 기록.

- [ ] **Step 3: 실제 브라우저 확인(4173, `npm run dev -- --strictPort`, 종료 후 포트 해제 확인)**
  문서작성 상세 패널에서 (1) 결재 대기 문서에 처리의견란이 없고 `승인`이 바로 처리되는지, (2) 반려·보완요청은 사유 팝업에서 사유가 비면 오류가 뜨는지, (3) 공지사항·협업공간·문서작성의 반응 줄이 `댓글 (N)`으로 보이고 굵기·색이 영업 수주 상세 제목과 같은지, (4) 375/768/1280px에서 겹침·잘림이 없는지 스크린샷으로 확인.

- [ ] **Step 4: 문서 작성·PROGRESS 갱신**
  작업지시서·계획서·사양서·결과서를 위 경로에 작성(설계 문서 §4.1 링크, DB 작업 없음 명시, 기존 4173 서버를 재사용했다면 종료하지 않음). `PROGRESS.md`의 최근 작업내역에 1단계 완료와 다음 단계(2단계 문서번호)를 기록.

---

## Self-Review

- 스펙 §4.1 전부 대응: 입력란 제거(Task 1), 반려 필수 유지(Task 1 유지 단언·기존 테스트), 댓글 표시(Task 2). 문서·검증은 Task 3.
- 이름/시그니처 일관: `FeedReactionBar.commentCount`, `handleAction`, `actionComment` 상태 명칭이 코드와 일치.
- 2~7단계는 서로 다른 DB·백엔드 조사가 필요해 별도 계획서로 작성한다(스펙 §5).
