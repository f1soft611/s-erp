# 그룹웨어 2단계: 공지사항·자료실·협업공간 문서번호 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 공지사항(`NT-`), 자료실(`AR-`), 협업공간 글(`WS-`)에 `PREFIX-YYYYMMDD-NNNN` 문서번호를 저장하고, 공지사항·협업공간 상세 패널 상단에 `문서번호: …`로 표시한다.

**Architecture:** 두 테이블(`tb_board_post`, `tb_groupware_workspace_post`)에 nullable `doc_no`를 추가하고, 기존 글은 작성일 순서로 채운 뒤 `tb_id_sequence`를 그 값까지 올린다. 신규 글은 문서작성(`EA-`)과 같은 `IdSequenceService.nextValue`로 채번하는 공용 발급기를 INSERT 직전에 호출한다. 프론트는 `PostDetailPanel`의 기존 `subtitle`에 번호를 넘긴다. 자료실은 화면 표시 없음(저장만).

**Tech Stack:** Java 8 / Spring Boot / MyBatis(XML), PostgreSQL, React + TypeScript + Vitest

**Spec:** `docs/superpowers/specs/2026-12-14-groupware-document-enhancement-design.md` §4.2

## Global Constraints

- Java 8 문법·API만(`List.of`, `var`, `isBlank` 등 금지). 기존 Controller/Service/DAO 계층 유지.
- DB 변경은 스크립트만 작성한다. **중앙 DB는 오너만 적용하며 에이전트는 적용·접속 시도를 하지 않는다**(메모리 규칙). 적용 전 확인은 읽기 전용 MCP만.
- 스크립트 4곳을 같은 내용으로 둔다: `db/migrations/20261214_1000_add_groupware_post_doc_no.sql`(+ `_rollback.sql`), `backend/DATABASE/20261214/20261214_001_*`, `docs/database/20261214/20261214_001_*`(SQL·변경 이력 `.md`·롤백), 그리고 `docs/database/db-schema.md` 갱신. 한 파일 = 한 변경, 머리 주석에 목적·대상·영향·롤백.
- 번호 형식 `NT-YYYYMMDD-NNNN`, `AR-…`, `WS-…`(순번 4자리 0 채움). 한 번 부여한 번호는 바꾸지 않는다. 채번 키: `NOTICE_POST_NO`, `ARCHIVE_POST_NO`, `WORKSPACE_POST_NO`, scope1=테넌트ID, scope2=`yyyyMMdd`.
- 영문 소문자·숫자·하이픈 결과 폴더, 문서 파일명 `YYYYMMDD_NNN_제목_문서유형.md`. 커밋은 요청 시에만.

## Review Focus

- 기존 99건(공지 88, 자료실 11)과 협업공간 37건이 번호 중복·누락 없이 채워지고, 같은 날 신규 글이 기존 번호와 충돌하지 않는다(채번 순번 선반영, Task 1·2 테스트/대조 쿼리).
- 삭제된(`is_deleted='Y'`) 글도 번호를 갖고, 번호가 재사용되지 않는다.
- 동시에 두 글을 등록해도 번호가 겹치지 않는다(`nextValue`의 ON CONFLICT 증가, Task 2 단위 테스트).
- 마이그레이션이 적용되기 전에 새 코드가 배포되면 INSERT가 실패한다 — 적용 선행 순서를 결과서에 명시(Task 4).
- 번호가 없는 상세(구 응답)에서 패널에 `문서번호: ` 빈 값이 나오지 않는다(Task 3 테스트).

---

### Task 1: 마이그레이션 스크립트와 스키마 문서

**Files:**
- Create: `db/migrations/20261214_1000_add_groupware_post_doc_no.sql`, `db/migrations/20261214_1000_add_groupware_post_doc_no_rollback.sql`
- Create: `backend/DATABASE/20261214/20261214_001_add_groupware_post_doc_no.sql`, `…_001_change_groupware_post_doc_no.md`, `…_001_rollback.sql` (동일 사본을 `docs/database/20261214/`에도)
- Modify: `docs/database/db-schema.md`(두 테이블 `doc_no` 반영)

**Interfaces:**
- Produces: `tb_board_post.doc_no varchar(30) NULL`, `tb_groupware_workspace_post.doc_no varchar(30) NULL`, 각 `(tenant_id, doc_no) WHERE doc_no IS NOT NULL` UNIQUE 인덱스, `tb_id_sequence`의 세 키가 기존 건수까지 선반영된 상태.

- [ ] **Step 1: 사전 확인(읽기 전용 MCP `s-erp-postgresql-readonly`)** — 건수 기준값 기록: `select board_type_code,count(*) from tb_board_post group by 1`(현재 NOTICE 88, ARCHIVE 11), `select count(*) from tb_groupware_workspace_post`(현재 37), 기존 `doc_no` 컬럼 부재 확인(`describe_table`).
- [ ] **Step 2: SQL 작성** — `BEGIN; … COMMIT;`, `current_database()` 확인과 preflight(`doc_no` 컬럼 이미 존재하면 중단). (a) `ALTER TABLE … ADD COLUMN doc_no varchar(30)` 두 테이블. (b) 백필: `row_number() over (partition by tenant_id, board_type_code, created_at::date order by created_at, post_id)`를 `prefix || to_char(created_at::date,'YYYYMMDD') || '-' || lpad(rn::text,4,'0')`로 `UPDATE`(NOTICE→`NT-`, ARCHIVE→`AR-`, 협업공간→`WS-`, 삭제 행 포함). (c) 그룹별 최대 순번을 `INSERT INTO tb_id_sequence … ON CONFLICT (generator_key, scope_key_1, scope_key_2) DO UPDATE SET last_issued_value = GREATEST(기존, EXCLUDED)`로 선반영(`scope_key_1`=tenant_id 문자열, `scope_key_2`=yyyymmdd). (d) 부분 UNIQUE 인덱스 두 개. (e) 사후 검증 `DO` 블록: `doc_no IS NULL` 건수 0, 중복 0이 아니면 `RAISE EXCEPTION`.
- [ ] **Step 3: 롤백 작성** — 인덱스 삭제, `tb_id_sequence`의 세 `generator_key` 행 삭제, 컬럼 삭제.
- [ ] **Step 4: 변경 이력 `.md`와 사본, `db-schema.md` 갱신** — 날짜, 변경 내용, 대상 테이블, 영향 범위(백필 대상 건수: 공지 88·자료실 11·협업공간 37 기준), 롤백, 상태 `미적용(오너 확인 대기)`.
- [ ] **Step 5: 검증** — SQL 문법은 적용하지 않고 읽어서 확인(`scripts/apply-migration.sh`는 **실행하지 않는다**: 대상 DB 접속 금지). 채팅에 스크립트 요약(무엇을·몇 행·롤백)을 올려 오너 확인을 요청한다.

### Task 2: 백엔드 채번·저장·조회

**Files:**
- Create: `backend/src/main/java/egovframework/let/groupware/shared/service/GroupwareDocumentNoGenerator.java`(인터페이스·구현 규칙은 `ShareTokenCodec`와 같은 위치·패턴, 구현 클래스는 `service/impl/`), 테스트 `backend/src/test/java/egovframework/let/groupware/shared/service/GroupwareDocumentNoGeneratorTest.java`
- Modify: `NoticeBoard_SQL_postgresql.xml`(`insertNoticePost`, 목록·상세 select의 `p.writer_name` 인접 컬럼), `ArchiveBoard_SQL_postgresql.xml`(`insertArchivePost`), `Workspace_SQL_postgresql.xml`(`insertPost`, `postColumns`)
- Modify: `NoticeBoardServiceImpl.java`(~357 `insertNoticePost` 호출 직전), `ArchiveBoardServiceImpl.java`(`uploadFile` ~156, `createPost` ~261), `WorkspacePostServiceImpl.java`(~158)
- Modify: `NoticeBoardPostVO.java`, `WorkspacePostVO.java`(`docNo` 필드와 getter/setter; 응답 JSON 이름 `docNo`)

**Interfaces:**
- Produces: `String GroupwareDocumentNoGenerator.issue(DocType type, Long tenantId) throws Exception` — `DocType`은 열거형 `NOTICE("NT","NOTICE_POST_NO")`, `ARCHIVE("AR","ARCHIVE_POST_NO")`, `WORKSPACE("WS","WORKSPACE_POST_NO")`. 반환 예 `NT-20261214-0001`.
- Consumes: `IdSequenceService.nextValue(generatorKey, tenantId.toString(), yyyyMMdd)`.
- 각 INSERT 맵에 `docNo` 키를 추가하고 SQL이 `#{docNo}`를 저장. 응답 VO의 `docNo`는 select가 채운다(자료실은 저장만, 조회 응답 변경 없음).

- [ ] **Step 1: 실패하는 테스트** — `GroupwareDocumentNoGeneratorTest`: ① `nextValue`가 3을 돌려줄 때 `issue(NOTICE, 7L)`이 `"NT-" + 오늘yyyyMMdd + "-0003"`, ② 종류별 접두어(`AR-`, `WS-`)와 generatorKey(`ARCHIVE_POST_NO`, `WORKSPACE_POST_NO`), scope1이 `"7"`, scope2가 오늘 yyyyMMdd로 호출됨, ③ 순번 12345는 `-12345`로(4자리 초과 시 잘리지 않음). `IdSequenceService`는 목(mock)으로 대체(이 테스트의 단위가 채번 호출 인자이므로 허용).
- [ ] **Step 2: 실패 확인** — `scripts/test-backend.sh GroupwareDocumentNoGeneratorTest`(JDK 17이 없어 스크립트가 실패하면 원인을 결과서에 기록하고 같은 옵션의 Maven 직접 실행으로 대체). Expected: 클래스 없음으로 FAIL.
- [ ] **Step 3: 발급기 구현** — 위 시그니처. 날짜는 `LocalDate.now()`의 `BASIC_ISO_DATE`(문서작성과 동일).
- [ ] **Step 4: 서비스·매퍼 연결 테스트** — 기존 서비스 테스트(`backend/src/test/java/egovframework/let/groupware/community/{notice,archive,workspace}/service`)와 같은 방식으로: 등록 시 DAO `insert*`에 전달되는 맵에 `docNo`(`NT-`/`AR-`/`WS-` 형식)가 들어가는지 각각 한 개씩 추가. 매퍼 테스트(`…/mapper`)가 있으면 insert·select 매핑에 `doc_no`가 들어갔는지 단언 추가.
- [ ] **Step 5: 구현** — 서비스 세 곳에서 INSERT 직전 `docNo` 발급·맵 추가, 매퍼 INSERT에 `doc_no, #{docNo}`, 공지·협업공간 select에 `doc_no`(`<result property="docNo" column="doc_no"/>`), VO에 필드. 자료실 `uploadFile`/`createPost` 둘 다 적용.
- [ ] **Step 6: Java 8 호환·통과 확인** — `scripts/test-backend.sh`로 변경 영역 테스트(`GroupwareDocumentNoGeneratorTest`와 위 서비스·매퍼 테스트), 이어서 `javac --release 8` 호환 컴파일 확인. Expected: 전부 PASS.

### Task 3: 프론트엔드 표시

**Files:**
- Modify: `frontend/src/pages/groupware/community/notice/types/community.types.ts`(공지 API 타입·화면 항목에 `docNo?: string | null`), `notice/data/noticePostAdapter.ts`(매핑), `notice/CommunityNoticePage.tsx`(~270)·`notice/components/NoticeLinkedDetailPanel.tsx`(~50)의 `PostDetailPanel`에 `subtitle`
- Modify: `workspace/types/workspace.types.ts`(글 타입 `docNo`), `workspace/data/workspaceFeedAdapter.ts`, `workspace/WorkspacePage.tsx`(~489 `PostDetailPanel title="글 상세"`)에 `subtitle`
- Test: `frontend/tests/notice-page.test.tsx`, `frontend/tests/workspace-screen.test.tsx`(또는 공지·협업공간 상세 패널을 렌더링하는 기존 테스트)

**Interfaces:**
- Consumes: 서버 응답의 `docNo`(Task 2).
- Produces: 패널 상단 부제 `문서번호: ${docNo}`(문서작성 상세와 동일 문구). `docNo`가 비어 있으면 `subtitle`을 넘기지 않는다.

- [ ] **Step 1: 실패하는 테스트** — 공지 상세 패널: `docNo: 'NT-20261214-0001'` 응답에서 `문서번호: NT-20261214-0001`이 보임. 협업공간 상세 패널: `WS-20261214-0001`. 각각 `docNo` 없음/빈 문자열일 때 `문서번호` 텍스트가 없음.
- [ ] **Step 2: 실패 확인** — `cd /d/f1soft/dev/react/S-ERP/frontend && NODE_OPTIONS=--no-experimental-webstorage npx vitest run tests/notice-page.test.tsx tests/workspace-screen.test.tsx`. Expected: 추가한 단언 FAIL.
- [ ] **Step 3: 구현** — 타입·어댑터에 `docNo`, 두 공지 패널과 협업공간 패널에 `subtitle={docNo ? `문서번호: ${docNo}` : undefined}`.
- [ ] **Step 4: 통과 확인** — 위 명령 + `tests/notice-page-local-updates.test.tsx tests/workspace-feed-post.test.tsx`. Expected: PASS.

### Task 4: 검증·문서

**Files:** `docs/directions|plan|spec/20261214/…`, `docs/result/20261214/groupware-document-no/`, `PROGRESS.md`

- [ ] **Step 1:** `scripts/build-frontend.sh --rules`(JDK 오류 시 `npm run build && npm run ci:rules`), 백엔드 `scripts/build-backend.sh` 또는 Maven 컴파일. Expected: 성공.
- [ ] **Step 2: 오너 적용 후 확인(오너가 적용했다고 알려준 뒤에만)** — 읽기 전용 MCP로 `doc_no IS NULL` 0건, `(tenant_id, doc_no)` 중복 0건, 종류별 건수가 사전 기준값과 일치, `tb_id_sequence` 세 키 존재를 확인하고 결과서에 기록. 적용 전이면 "미적용"으로 기록하고 이 단계를 완료로 표시하지 않는다.
- [ ] **Step 3: 브라우저 확인** — 로그인 계정이 확보된 경우 공지·협업공간 상세 패널 상단 번호를 375/768/1280px 스크린샷으로 확인, 없으면 미수행으로 기록.
- [ ] **Step 4: 문서** — 작업지시서·계획서·사양서·결과서(적용 선행 순서: DB 적용 → 백엔드 배포, 복사용 커밋 제목·내용 포함)와 `PROGRESS.md`(2단계 상태, 다음 3단계) 갱신.

---

## Self-Review

- 스펙 §4.2 전부: 컬럼·채번(Task 1·2)·기존 글 채움·건수 대조(Task 1·4)·표시(Task 3)·자료실 저장만(Task 2)·스크립트 4곳과 db-schema(Task 1).
- 타입 일관: `GroupwareDocumentNoGenerator.issue(DocType, Long)`, 응답 필드 `docNo`, DB 컬럼 `doc_no`가 전 태스크에서 동일.
- 판단(Ruling 후보): `doc_no`를 NOT NULL로 하지 않고 nullable + 부분 UNIQUE로 둔다 — 마이그레이션 적용과 배포 사이 기존 서버가 번호 없이 INSERT해도 실패하지 않게 하기 위함, 모든 행 채움 확인 후 NOT NULL 전환은 후속.
- 3~7단계는 각각 별도 계획서.
