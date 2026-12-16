# 그룹웨어 3단계: 협업공간 공유하기·미리보기 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. 체크박스(`- [ ]`)로 진행을 기록한다.

**Goal:** 협업공간 글에서 `/s/<code>` 링크를 복사하고, 채팅·댓글 등에 붙인 링크가 카드 미리보기로 보이며, 링크를 열면 해당 글 상세가 열린다.

**Architecture:** 공통 단축 링크(`CommonShortLinkService`)에 `WORKSPACE_POST` 유형을 추가한다. 권한은 기존 `WorkspacePostService.getPost(user, postId)`(메뉴 read + 방 구성원 검증, 없으면 404/403)를 재사용해 서버가 판정한다. 링크는 글 ID + 임의 코드 기반이며 문서번호와 무관하다. 자료실은 제외한다.

**Tech Stack:** Spring Boot(Java 8), MyBatis(DB 변경 없음 — `content_type`에 CHECK 제약 없음, MCP 읽기 전용 확인), React/TS, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md` 3단계

## Global Constraints

- DB 변경 없음. Java 8 호환(`List.of` 등 금지). 성공 안내는 토스트, 오류는 화면 내 표시.
- 링크 목적지: `/groupware/community/workspace?workspacePostId=<id>` 형식(기존 `?dashboardPostId=` 패턴과 동일 계열). 다만 UI-009 규칙상 프론트 이동은 `navigate(path, { state })`로 한다.
- 접근 불가·삭제·타 방 글은 모두 동일한 404 `접근할 수 없는 링크입니다.`(존재 숨김).
- 문서번호는 미리보기 카드 부제에 `문서번호: WS-…`로 표시(번호 없으면 생략). 번호 검색은 제외.

## Review Focus

- 방 구성원이 아닌 사용자가 링크를 열면 글 존재 여부가 드러나지 않는다(404).
- 삭제된 글 링크는 404.
- 메뉴 read 권한이 없으면 링크 발급·열기 모두 거부.
- 이미 협업공간 화면이 열려 있는 상태에서 다른 글 링크를 열어도 상세가 바뀐다.
- 미리보기 본문은 HTML을 그대로 노출하지 않고 텍스트로 축약한다.

---

### Task 1: 백엔드 링크 유형 추가

**Files:**
- Modify: `backend/src/main/java/egovframework/com/common/service/impl/ShortLinkContentAccessImpl.java`, `ShortLinkContentAccess.java`, `CommonShortLinkServiceImpl.java`
- Test: `ShortLinkContentAccessImplTest`, `CommonShortLinkServiceImplTest`(기존 있으면 확장)

**Interfaces:**
- Produces: `requireReadable(user, "WORKSPACE_POST", id)`; `Map<String,Object> workspacePostPreview(LoginVO, Long)` → `postId, roomId, title, writerName, docNo, bodyText`; `resolveInternalDetails`가 `WORKSPACE_POST`에 destination `/groupware/community/workspace?workspacePostId=<id>`와 `preview` 반환.

- [ ] Step 1: 실패 테스트 — (a) 접근 가능 글은 통과, `getPost`가 404/403이면 `unavailable()` 404, (b) 미리보기 맵에 docNo·bodyText(HTML 제거) 포함, (c) destination/preview 반환.
- [ ] Step 2: 실행해 RED 확인(`mvn -B -q -f pom.xml test -Dtest=...`, JAVA_HOME=jdk-17.0.5).
- [ ] Step 3: `ShortLinkContentAccessImpl`에 `WorkspacePostService` 주입(생성자), `"WORKSPACE_POST"` 분기와 `workspacePostPreview` 구현; `CommonShortLinkServiceImpl` switch에 case와 preview 호출 추가. `getPost`의 ResponseStatusException(403/404)은 기존 `requireReadable` 래퍼가 404로 변환한다.
- [ ] Step 4: GREEN 확인 + 백엔드 전체 `mvn test`, `javac --release 8` 점검.

### Task 2: 프론트 링크 발급·이동·미리보기

**Files:**
- Modify: `shared/services/shortLink.service.ts`(타입 `WORKSPACE_POST`), `pages/share/InternalShortLinkPage.tsx`(DESTINATIONS), `shared/components/feed/shortLinkPreview.ts`(LABELS `협업공간 글`, 분기), `pages/groupware/community/workspace/services/workspace.service.ts`(`createWorkspacePostShareLink`), `hooks/useWorkspaceNotifiedPost.ts`(`requestedPostId` 지원 — `getPost`로 roomId 확인 후 `onOpen`), `WorkspacePage.tsx`(`location.state.shortLinkDetail.contentType==='WORKSPACE_POST'` 읽기)
- Test: `tests/workspace-share-link.test.tsx`(신규), `tests/short-link-preview*.test.ts`(기존 확장)

**Interfaces:**
- Consumes: Task 1 응답 `{contentType, contentId, destination, preview}`.
- Produces: `createWorkspacePostShareLink(postId): Promise<string>`(`createShortLink('WORKSPACE_POST', id)` 패턴, 공지 `noticeBoardService.ts:127` 참고).

- [ ] Step 1: 실패 테스트 — `/s/<code>` 해석 시 `/groupware/community/workspace`로 state 이동, 이미 열린 화면에서 글 ID가 바뀌면 상세 전환, 미리보기 카드(라벨·제목·작성자·`문서번호: …`·본문 텍스트), 접근 불가 시 오류 상태.
- [ ] Step 2: RED 확인.
- [ ] Step 3: 구현(위 파일). 이동 URL 쿼리 규칙(UI-009)은 `navigate(pathname, { state })`로 지켜 경고를 늘리지 않는다.
- [ ] Step 4: GREEN + `tsc` + `npm run ci:rules` 경고 수 비교.

### Task 3: 공유하기 메뉴(더보기)

**Files:**
- Modify: `workspace/components/WorkspaceFeedPost.tsx`(더보기 메뉴에 `공유하기`), `workspace/components/PostDetailPanel` 호출부
- Test: `tests/workspace-feed-post.test.tsx`, `tests/workspace-screen.test.tsx`

- [ ] Step 1: 실패 테스트 — 읽기 권한 사용자도 `글 더보기 > 공유하기`가 보임(수정은 작성자·write만 유지), 클릭 시 링크가 클립보드에 복사되고 토스트 `링크를 복사했습니다.`, 실패 시 화면 내 오류.
- [ ] Step 2: RED → Step 3: 메뉴 구성 변경(현재 메뉴는 작성자+write에게만 표시되므로 공유는 별도 조건) → Step 4: GREEN.

### Task 4: 검증·문서

- [ ] 전체 백엔드 `mvn test`, 프론트 관련 vitest, `tsc`, `ci:rules`, Java 8 점검.
- [ ] 브라우저 375/768/1280px(가능 시): 링크 복사 → 새 탭 열기 → 글 상세, 미리보기 카드.
- [ ] 문서: `docs/directions|plan|spec/20261214/…_003…`, 결과서 `docs/result/20261214/groupware-workspace-share-preview/`, PROGRESS.md 갱신(커밋은 요청 시).
