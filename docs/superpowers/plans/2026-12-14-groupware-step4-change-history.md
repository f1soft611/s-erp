# 그룹웨어 4단계: 변경 이력 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. 체크박스(`- [ ]`)로 진행을 기록한다.

**Goal:** 문서작성(전자결재 문서)·공지사항·자료실·협업공간 글의 등록/수정/삭제 이력을 `tb_system_change_history`에 남기고, 문서작성·공지·협업공간 상세의 `더보기 > 이력보기`와 이력관리 화면에서 조회한다.

**Architecture:** 기존 `SystemChangeHistoryService`(`recordCreate/Update/Delete`)를 각 서비스의 트랜잭션 메서드에서 호출한다. `ChangeDoc`에 4종을 등록하고 공통코드(`CHANGE_MODULE`에 `GROUPWARE`, `CHANGE_DOC_TYPE` 4종)를 seed 스크립트로 추가한다(오너 적용). 조회는 기존 `GET /api/v1/system/history/change/documents/{docType}/{docId}`와 `ChangeHistoryPanel`을 재사용한다.

**Tech Stack:** Spring Boot(Java 8), MyBatis, React/TS, Vitest. 기록 실패는 savepoint로 격리되어 업무에 영향을 주지 않는다.

**Spec:** `docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md` 4단계

## Global Constraints

- Java 8 호환. 공통코드 seed는 스크립트까지만 작성하고 중앙 DB 적용·접속은 오너가 한다(`db/migrations` + `backend/DATABASE` + `docs/database` + `db-schema.md`).
- 등록 값(조사 완료): `ChangeDoc` 신규 4종 모듈 `GROUPWARE`, 읽기 메뉴 경로 — `APPROVAL_DOCUMENT`(전자결재 문서) `/groupware/doc/write`, `NOTICE`(공지사항) `/groupware/community/notice`, `BOARD_ARCHIVE`(자료실) `/groupware/community/archive`, `WORKSPACE_POST`(협업공간 글) `/groupware/community/workspace`. 네 경로는 `tb_menu`에 존재함을 MCP로 확인.
- `CHANGE_MODULE`에는 현재 SALES·MATERIALS·STOCK·QUALITY·COMMON·HR만 있어 `GROUPWARE`(그룹웨어) 항목을 seed로 추가해야 이력관리 필터에 보인다.
- 스냅샷 제외: 본문 HTML/JSON(`contentsHtml`, `contentsJson`, `contents`, `body`), 조회수·댓글 수·프로필 이미지 등 표시용 값은 `@HistoryIgnore`. 첨부·댓글 자체는 별도 기록하지 않는다.
- **시스템 댓글(오너 결정, 2026-12-14): 공지사항·협업공간에만 남기고, 문서작성·자료실은 이력 테이블에만 남긴다. 현재 댓글 구조·댓글 수 계산은 바꾸지 않는다.** `SystemCommentWriter`는 `CommentOwner` 외에 `NOTICE`→owner_type `NOTICE`, `WORKSPACE_POST`→owner_type `WORKSPACE` 매핑을 갖는다(`CommentOwner`에는 추가하지 않는다 — 공통 댓글 API·공유 링크 접근 경로에 영향이 없도록). 협업공간은 댓글 조회(`selectComments`)에 `comment_type=USER` 조건이 있어 시스템 댓글을 보이게 하려면 조회에서만 조건을 풀고, 수정·삭제·위치 조회·멘션·알림은 USER 전용으로 유지한다. 협업공간 화면은 시스템 댓글을 `isSystemEvent`로 표시하고 댓글 수에서 제외한다(수는 사용자 댓글만 센다). 공지는 기존 계산(시스템 댓글 포함)을 그대로 둔다.
- 문서번호는 `docNo`(2단계)를 이력의 `doc_no`로 쓴다. 전자결재 문서는 기존 `EA-…` 번호. 번호가 없는 구 데이터는 null.
- 협업공간은 글 삭제 API가 없으므로 등록·수정(이동 포함)만 기록한다.
- 범위 밖: 결재선 승인/반려 진행 이력(5·7단계 내 활동에서 다룸), 좋아요·북마크.

## Review Focus

- 업무 저장이 롤백되면 이력도 남지 않는다(같은 트랜잭션).
- 이력 기록이 실패해도 저장은 성공한다(기존 savepoint 계약).
- 본문만 바뀌지 않은 저장(변경 없음)은 이력을 남기지 않는다.
- 다른 사용자가 이력보기를 열 때 해당 메뉴 READ 권한이 없으면 403, 타 테넌트 문서 ID는 빈 결과.
- 공지 수정 시 조회수 증가·상단고정 토글이 이력을 만들지 않는다(고정은 의도적으로 이력 대상인지 Task 2에서 결정·원장 기록).

---

### Task 1: ChangeDoc 등록 + 공통코드 seed

**Files:**
- Modify: `backend/src/main/java/egovframework/let/system/history/change/service/ChangeDoc.java`
- Create: `db/migrations/20261214_1100_seed_groupware_change_history_codes.sql`(+`_rollback.sql`), 동일 사본 `backend/DATABASE/20261214/20261214_002_*`, `docs/database/20261214/20261214_002_*`(sql/rollback/변경 이력 md), `docs/database/db-schema.md` 변경 이력 줄
- Test: `ChangeDocTest`(기존 있으면 확장) — 4종 모듈·라벨·경로, `fromName`.

**Interfaces:** Produces `ChangeDoc.APPROVAL_DOCUMENT/NOTICE/BOARD_ARCHIVE/WORKSPACE_POST`.

- [ ] Step 1: 실패 테스트(4종 등록값, 모듈 `GROUPWARE`) → RED.
- [ ] Step 2: enum 4줄 추가 → GREEN. 이력관리 화면의 모듈/종류 필터가 enum·공통코드 기준으로 동작하는지 기존 테스트로 확인.
- [ ] Step 3: seed 스크립트(`20261205_1102` 선례 형식): `CHANGE_MODULE`에 `GROUPWARE` 추가(ON CONFLICT DO NOTHING), `CHANGE_DOC_TYPE` 4종을 그 하위로 추가. 롤백·변경 이력 문서 작성. **오너 확인 후 적용**(에이전트는 적용하지 않음).

### Task 2: 공지사항·자료실·협업공간 기록

**Files:** `NoticeBoardServiceImpl`, `ArchiveBoardServiceImpl`, `WorkspacePostServiceImpl`(각 생성자에 `SystemChangeHistoryService` 추가, 기존 테스트 생성자 갱신), `NoticeBoardPostVO`·`ArchiveBoardPostVO`·`WorkspacePostVO`(`@HistoryIgnore`), 각 서비스 테스트.

**Interfaces:** Consumes Task 1 enum, 2단계 `docNo`. 호출: 등록 `recordCreate(doc, tenantId, userId, postId, docNo, afterVO)`, 수정 `recordUpdate(… before, after)`(수정 전 조회 필요), 삭제 `recordDelete(… before)`.

- [ ] Step 1: 실패 테스트 — 공지 create/update/delete, 자료실 uploadFile·createPost/updatePost/deletePost·updateFile(파일명·폴더 변경), 협업 create/update/movePost에서 mock `SystemChangeHistoryService` 호출과 인자(doc, docNo, 제외 필드) 검증. 공지 조회수 증가·`updatePinned`는 미기록 확인.
- [ ] Step 2: RED → Step 3: 각 서비스에 호출 추가(수정은 변경 전 VO를 먼저 조회) → Step 4: GREEN + 백엔드 전체 + Java 8 컴파일.

### Task 2b: 공지·협업공간 시스템 댓글 표시

**Files:** `SystemCommentWriter`(매핑), `Workspace_SQL_postgresql.xml selectComments`, `workspace.service.ts toComment`·`WorkspaceComment` 타입(`systemEvent?`), `WorkspaceFeedPost`/댓글 수 계산, 테스트.

- [ ] Step 1: 실패 테스트 — 공지 등록/수정/삭제 시 `owner_type=NOTICE`, 협업 등록/수정 시 `owner_type=WORKSPACE` SYSTEM 댓글 insert, 문서작성·자료실은 미생성, 협업 조회에 SYSTEM 포함·USER 수정/삭제는 SYSTEM에 적용 불가, 협업 댓글 수와 알림에서 SYSTEM 제외, 화면에서 시스템 배지 표시.
- [ ] Step 2: RED → Step 3: 구현 → Step 4: GREEN.

### Task 3: 문서작성(전자결재 문서) 이력 기록(시스템 댓글 없음)

**Files:** `DocumentApprovalWriteServiceImpl.saveDraft`(등록/수정), `DocumentApprovalInteractionServiceImpl.submit/deleteDocumentApproval`, 관련 VO `@HistoryIgnore`, 테스트.

- [ ] Step 1: 실패 테스트 — 임시저장 최초는 CREATE, 이후 저장은 UPDATE(제목·결재선·본문 제외 필드 변경), 삭제는 DELETE, 상신(상태 변경)은 UPDATE 1건. 승인/반려/회수의 상태 변화는 이 단계에서 기록 여부를 원장에 ruling으로 남기고(권장: 상태 변경도 UPDATE로 기록해 문서 이력에 보이게 함) 테스트로 고정.
- [ ] Step 2: RED → Step 3: 구현 → Step 4: GREEN.

### Task 4: 이력보기 UI + 검증·문서

**Files:** 문서작성 상세 더보기, `CommunityNoticePage`/`NoticeLinkedDetailPanel` 더보기, 협업공간 `WorkspaceFeedPost` 더보기 메뉴에 `이력보기` → `ChangeHistoryPanel docType docId`(작업표준서 `WorkStandardStatusDetailPanel` 선례). 자료실은 이력관리 화면에서만 조회.

- [ ] Step 1: 실패 테스트 — 각 상세 더보기에 `이력보기`가 있고 클릭 시 `ChangeHistoryPanel`이 해당 docType/docId로 열림, 권한 없음(403) 오류는 패널 내 표시.
- [ ] Step 2: RED → Step 3: 구현 → Step 4: GREEN, `tsc`, `ci:rules` 경고 수 비교.
- [ ] Step 5: 전체 테스트, 브라우저 375/768/1280px(가능 시), 작업지시서·계획서·사양서·결과서(`docs/result/20261214/groupware-change-history/`), PROGRESS.md 갱신. 커밋은 요청 시.
