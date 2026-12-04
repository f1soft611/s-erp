# 공통코드 그룹 잠금 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `tb_common_code_group.code_lock_yn`이 'Y'인 그룹의 상세코드·그룹 구조 변경을 서버 3경로에서 409로 차단하고, 화면에 잠금 표시와 읽기 전용을 적용한다.

**Architecture:** 컬럼 하나와 `CommonCodeGroupVO.codeLockYn`을 추가한다. 차단은 개별/일괄 저장이 모두 거치는 `CommonCodeItemServiceImpl`, `CommonCodeGroupServiceImpl`에 둔다. 일괄 저장은 이 두 서비스를 행마다 호출하고 `@Transactional`이므로 금지 변경이 하나라도 섞이면 전체 롤백된다. 프론트는 그룹 행의 `codeLockYn`으로 상세 그리드 편집·행 추가·삭제를 막는다.

**Tech Stack:** Spring Boot/eGovFrame(Java 8), MyBatis XML(PostgreSQL), JUnit/Mockito, React+TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-04-common-code-group-lock-design.md`

## Global Constraints

- Java 8 문법·API만 사용 (`List.of`, `var`, `isBlank` 금지).
- 컬럼: `code_lock_yn CHAR(1) NOT NULL DEFAULT 'N'`, 값은 'Y'/'N'.
- 차단 응답: `ResponseStatusException(HttpStatus.CONFLICT, "잠긴 공통코드 그룹은 상세코드를 변경할 수 없습니다.")` (그룹 삭제·구조 변경은 "잠긴 공통코드 그룹은 변경할 수 없습니다.").
- 잠긴 그룹에서 허용: `item_nm`, `item_nm_abbr`, `item_dc`(내 판단: 설명은 이름과 동일하게 취급), `sort_order`.
- 잠긴 그룹에서 차단: 상세 추가/삭제, `item_code` 변경, `use_at` 변경, `parent_item_id` 변경, 그룹 삭제, `group_code` 변경, `parent_group_id` 변경, 그룹 `use_at` 'N' 전환.
- `code_lock_yn`은 화면·API 입력으로 설정/변경 불가. 생성 시 항상 'N', 수정 SQL은 이 컬럼을 건드리지 않는다.
- DB 변경은 `docs/database/20261204/`와 `backend/DATABASE/20261204/`에 동일 파일로 기록: `20261204_001_add_common_code_group_lock.sql`, `20261204_001_change_common_code_group_lock.md`, `20261204_001_rollback.sql`. 번호 001은 해당 폴더가 비어 있음을 확인하고 사용.
- 기능 변경이므로 AGENTS.md에 따라 `docs/spec/20261204`·`docs/plan/20261204`에 사양/계획 문서, `docs/result/20261204/common-code-group-lock`에 결과·스크린샷(영문 소문자 경로) 작성. 사용자가 요청하지 않으면 커밋하지 않는다(아래 Commit 스텝은 사용자 요청 시에만).

## Review Focus

- 잠긴 그룹의 이름만 바꾼 행과 `useAt` 변경 행이 일괄 저장에 섞임: 전체 409, 이름 변경도 저장되지 않음.
- 클라이언트가 `itemCode`를 null/생략으로 보냄(기존 서비스는 기존값 유지): 변경으로 보지 않고 허용.
- `useAt` 값이 'n' 소문자 또는 빈 값: 서비스가 'N'/'Y'로 정규화하므로 정규화 후 기존값과 비교.
- 다른 테넌트의 잠긴 그룹 ID로 접근: 기존 `selectGroupById`가 테넌트로 걸러 404 유지.
- 잠긴 그룹을 새로 만들려는 payload에 `codeLockYn:'Y'`를 실어 보냄: 무시되고 'N'으로 생성.

---

### Task 1: DB 컬럼과 스키마 이력

**Files:**
- Create: `docs/database/20261204/20261204_001_add_common_code_group_lock.sql`, `..._001_change_common_code_group_lock.md`, `..._001_rollback.sql` 및 `backend/DATABASE/20261204/` 동일 3파일
- Modify: `docs/database/db-schema.md` (`tb_common_code_group` 항목에 컬럼 추가)

**Interfaces:**
- Produces: `tb_common_code_group.code_lock_yn CHAR(1) NOT NULL DEFAULT 'N' CHECK (code_lock_yn IN ('Y','N'))`

- [ ] **Step 1:** MCP `s-erp-postgresql-readonly`의 `describe_table(tableName=tb_common_code_group)`로 현재 컬럼을 재확인하고 결과 요약을 변경이력 md에 기록(행 데이터는 기록하지 않음).
- [ ] **Step 2:** 적용 SQL 작성: `ALTER TABLE tb_common_code_group ADD COLUMN IF NOT EXISTS code_lock_yn CHAR(1) NOT NULL DEFAULT 'N'`, CHECK 제약 `ck_common_code_group_code_lock`, `COMMENT ON COLUMN`. 롤백 SQL: 제약 DROP 후 컬럼 DROP. md에 날짜·내용·대상 테이블·영향 범위(기존 행 전부 'N')·롤백 방법을 기록.
- [ ] **Step 3:** 격리 테스트 DB(`s-erp-postgresql-test-write`)에서 접속 대상이 격리 DB임을 확인한 뒤 적용 SQL을 실행하고 `describe_table`로 컬럼 존재를 확인한다. 확인 실패 시 쓰기를 중단한다. 업무 DB에는 적용하지 않는다.
- [ ] **Step 4:** 롤백 SQL을 같은 테스트 DB에서 실행해 컬럼이 사라지는지 확인한 뒤 적용 SQL을 다시 실행한다.

### Task 2: 그룹 VO·매퍼에 codeLockYn 노출

**Files:**
- Modify: `backend/src/main/java/egovframework/let/co/master/commoncode/domain/model/CommonCodeGroupVO.java`
- Modify: `backend/src/main/resources/egovframework/mapper/let/co/master/commoncode/CommonCodeGroup_SQL_postgresql.xml` (`groupMap` resultMap, `selectGroupList`, `selectGroupById`의 SELECT 목록)
- Test: `backend/src/test/java/egovframework/let/co/master/commoncode/mapper/CommonCodeMapperJdbcTypeTest.java` (기존 패턴에 케이스 추가)

**Interfaces:**
- Produces: `CommonCodeGroupVO#getCodeLockYn(): String` ('Y'/'N'). `insertGroup`/`updateGroup` SQL은 변경하지 않는다(생성 시 컬럼 기본값 'N').

- [ ] **Step 1:** 실패 테스트: 매퍼 XML을 읽어 `selectGroupById`, `selectGroupList` 모두 `code_lock_yn`을 SELECT하고 `updateGroup`에는 `code_lock_yn`이 없음을 단언(`CommonCodeMapperJdbcTypeTest`가 XML을 파싱하는 방식과 동일하게).
- [ ] **Step 2:** 실행해 FAIL 확인: `cd backend && mvn test -Dtest=CommonCodeMapperJdbcTypeTest`
- [ ] **Step 3:** `CommonCodeGroupVO`에 `@Schema(description = "상세코드 잠금 여부(Y/N)") private String codeLockYn;` 추가, 매퍼 resultMap에 `<result property="codeLockYn" column="code_lock_yn"/>`와 두 SELECT에 `g.code_lock_yn` 추가.
- [ ] **Step 4:** 같은 명령으로 PASS 확인.

### Task 3: 서버 차단 로직 (아이템·그룹 서비스)

**Files:**
- Modify: `backend/src/main/java/egovframework/let/co/master/commoncode/service/impl/CommonCodeItemServiceImpl.java` (`createItem`, `updateItem`, `deleteItem`)
- Modify: `backend/src/main/java/egovframework/let/co/master/commoncode/service/impl/CommonCodeGroupServiceImpl.java` (`updateGroup`, `deleteGroup`)
- Test: `backend/src/test/java/egovframework/let/co/master/commoncode/service/impl/CommonCodeItemServiceImplTest.java`, `CommonCodeBatchServiceImplTest.java`, 신규 `CommonCodeGroupServiceImplTest.java`

**Interfaces:**
- Consumes: Task 2의 `CommonCodeGroupVO#getCodeLockYn()`.
- Produces: 각 서비스의 private `void assertItemChangeAllowed(...)` / `assertGroupChangeAllowed(...)`는 구현 선택. 외부 계약은 "잠긴 그룹에서 금지 변경 → `ResponseStatusException` 409, DAO 쓰기 메서드 미호출".

- [ ] **Step 1:** 실패 테스트 작성 (Mockito, 기존 테스트의 DAO mock 패턴 사용). 그룹은 `codeLockYn='Y'`, 기존 아이템은 `itemCode="10"`, `useAt="Y"`, `parentItemId=null`.
  - `createItem_lockedGroup_throwsConflict`, `deleteItem_lockedGroup_throwsConflict`
  - `updateItem_lockedGroup_codeChange_throwsConflict`(payload.itemCode="20"), `..._useAtChange_throwsConflict`(payload.useAt="N"), `..._parentChange_throwsConflict`
  - `updateItem_lockedGroup_nameSortAbbrDescOnly_succeeds`(itemCode null 또는 "10", useAt "Y", itemNm/sortOrder/itemNmAbbr/itemDc 변경 → `updateItem` DAO 호출됨)
  - `updateItem_lockedGroup_lowercaseUseAt_normalizedBeforeCompare`(useAt "y"는 허용, "n"은 409)
  - `updateGroup_lockedGroup_codeChange_throwsConflict`, `..._useAtN_throwsConflict`, `..._nameOnly_succeeds`; `deleteGroup_lockedGroup_throwsConflict`
  - `createGroup_ignoresCodeLockYnInPayload`: 생성 파라미터 Map에 `codeLockYn` 키가 없음을 단언
  - 배치: `saveBatch_lockedGroup_mixedNameAndUseAtChange_rejectsWhole`(이름 행 다음에 useAt 행 → 409 전파, 서비스 계약상 `@Transactional` 롤백 대상)
  - 모든 409 케이스에서 `verify(dao, never()).insertItem/updateItem/deleteItem/updateGroup/deleteGroup`.
- [ ] **Step 2:** 실행해 FAIL 확인: `cd backend && mvn test -Dtest="CommonCode*Test"`
- [ ] **Step 3:** 구현. 잠금 판정은 `"Y".equals(group.getCodeLockYn())`. `updateItem`은 서비스가 이미 계산하는 정규화된 값(`itemCode`: 입력이 null이면 기존값, `useAt`: "N" 비교 대소문자 무시)과 `existing`을 비교하며, `parentItemId`는 `Objects.equals`로 비교. `updateGroup`의 `groupCode`는 입력이 null이면 변경 아님. 409 메시지는 Global Constraints 문구 그대로. 검증은 DAO 쓰기 호출 이전에 수행.
- [ ] **Step 4:** 같은 명령으로 PASS 확인, 이어서 `mvn test -Dtest="CommonCode*Test"`가 기존 테스트까지 모두 통과하는지 확인.
- [ ] **Step 5:** 컨트롤러 계약 확인: `CommonCodeApiControllerTest`에 잠긴 그룹 아이템 삭제 시 서비스가 던진 409가 응답 상태 409로 전달되는 케이스 추가(기존 `ResponseStatusException` 처리 방식 확인 후 동일하게). 실행: `mvn test -Dtest=CommonCodeApiControllerTest`.

### Task 4: 격리 DB 실데이터 검증 (3경로)

**Files:**
- Test: 기존 `*PostgresIntegrationTest` 패턴(`WorkStandardHttpTransactionPostgresIntegrationTest`)을 따라 신규 `backend/src/test/java/egovframework/let/co/master/commoncode/controller/CommonCodeLockPostgresIntegrationTest.java`

**Interfaces:**
- Consumes: Task 1 컬럼이 적용된 격리 테스트 DB, Task 3 서비스.

- [ ] **Step 1:** 실패 테스트: 격리 DB에 테스트 전용 그룹(`code_lock_yn='Y'`, 상세 2건)을 만들고 HTTP로 (a) 개별 상세 삭제, (b) 일괄 저장으로 `useAt` 변경, (c) 그룹 삭제를 호출해 각각 409와 DB 행 불변을 단언; (d) 이름·정렬 수정은 200. 접속 대상이 격리 DB가 아니면 테스트를 건너뛰는 기존 가드를 그대로 재사용. 테스트 데이터는 종료 시 정리.
- [ ] **Step 2:** 실행해 결과 확인(Task 3 완료 후이므로 PASS가 기대값): 기존 통합 테스트가 쓰는 실행 방식(해당 클래스 Javadoc/프로필)을 따른다. 격리 DB 미접속으로 건너뛰면 "미실행"으로 결과 문서에 기록하고 PASS로 보고하지 않는다.

### Task 5: 프론트엔드 잠금 표시와 읽기 전용

**Files:**
- Modify: `frontend/src/pages/co/master/common-code/types/commonCodeManagement.types.ts` (`CommonCodeGroupRow`에 `codeLockYn: 'Y' | 'N'`)
- Modify: `frontend/src/pages/co/master/common-code/services/commonCodeManagement.service.ts` (`CommonCodeGroupApiRow.codeLockYn`, `toGroupRow`에서 `'Y'`만 'Y', 그 외 'N'; `buildCommonCodeBatchPayload`는 `codeLockYn`을 전송하지 않음)
- Modify: `frontend/src/pages/co/master/common-code/components/CommonCodeManagementPanel.tsx` (`createGroupRow`에 `codeLockYn:'N'`; `itemGridColumns`와 그리드 props: 잠긴 그룹 선택 시 `itemCode`/`useAt`/`parentItemNm`/체크박스 편집 불가, `createRow` 미제공, 컨텍스트 메뉴 추가·삭제 비활성; 헤더 "선택 그룹: …"에 자물쇠 아이콘과 안내 문구 "잠긴 그룹입니다. 이름·정렬순서·약어·비고만 수정할 수 있습니다."; 그룹 삭제 버튼은 `isGroupDeleteDisabled`에 잠금 조건 추가)
- Test: `frontend/tests/common-code-management.service.test.ts`, `frontend/tests/common-code-management-page.test.tsx`
- Modify: `frontend/src/pages/f1-grid-docs/F1-GRID.md` 또는 해당 공통코드 문서의 사용자 흐름 절(관련 문서가 있는 경우 같은 작업에서 갱신)

**Interfaces:**
- Consumes: 서버 그룹 응답의 `codeLockYn`.
- Produces: `CommonCodeGroupRow.codeLockYn: 'Y' | 'N'`.

- [ ] **Step 1:** 실패 테스트:
  - 서비스: `toGroupRow({codeLockYn:'Y'}).codeLockYn === 'Y'`, 누락/'n'/기타는 'N'; `buildCommonCodeBatchPayload` 결과의 어떤 그룹 행에도 `codeLockYn` 키가 없음.
  - 페이지(`common-code-management-page.test.tsx`의 렌더 패턴 사용): 잠긴 그룹 선택 시 "잠긴 그룹입니다" 문구 표시, 상세 추가 동작(`createRow`)·삭제 컨텍스트 메뉴 비활성, `itemCode`·`useAt` 셀 편집 불가, `itemNm` 셀은 편집 가능; 잠기지 않은 그룹에서는 기존 동작 유지.
- [ ] **Step 2:** 실행해 FAIL 확인: `cd frontend && npm run test -- tests/common-code-management.service.test.ts tests/common-code-management-page.test.tsx`
- [ ] **Step 3:** 구현(위 Files 항목). 서버가 최종 방어선이므로 프론트는 UX 용도. 저장 중(`saving`) 편집 차단 기존 로직과 충돌하지 않게 `editable` 합성.
- [ ] **Step 4:** 같은 명령 PASS 확인 후 `npm run test`, `npm run build` 전체 통과 확인.

### Task 6: 문서·결과·종합 검증

**Files:**
- Create: `docs/plan/20261204/20261204_003_공통코드그룹잠금_계획서.md`, `docs/spec/20261204/20261204_003_공통코드그룹잠금_상세사양서.md` (이 계획·설계 문서를 날짜 규칙 문서로 정리하고 링크)
- Create: `docs/result/20261204/common-code-group-lock/result.md`와 `screenshots/`

- [ ] **Step 1:** 격리 DB에 잠긴 그룹을 만들고 로컬 앱을 띄워(`run` 스킬 사용) 영문 경로로 스크린샷 저장: 잠긴 그룹(자물쇠·안내문·편집 불가 셀), 잠기지 않은 그룹(기존 동작), 금지 동작 시 409 메시지 토스트.
- [ ] **Step 2:** 결과 문서에 완료 기준 4개 각각의 검증 결과(테스트 명령과 출력 요약), DB MCP 확인 근거, 격리 DB 통합 테스트 실행 여부(미실행이면 사유), 복사해 쓸 수 있는 커밋 제목/내용(예: "feat: 공통코드 그룹 상세코드 잠금")을 기록.
- [ ] **Step 3:** 최종 검증: `cd backend && mvn test`, `cd frontend && npm run test && npm run build`가 모두 통과하는지 확인하고 실패가 있으면 그대로 보고.
- [ ] **Step 4 (사용자가 요청한 경우에만):** 변경 파일을 add하고 `feat: 공통코드 그룹 상세코드 잠금`으로 커밋.
