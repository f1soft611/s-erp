# 공통코드 그룹 잠금 — 플랫폼 관리자 화면 설정 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 플랫폼 관리자가 공통코드 관리 그룹 그리드의 "잠금" 체크 컬럼으로 `code_lock_yn`을 설정·해제하고 저장한다.

**Architecture:** 서버가 최종 방어선이다. 서비스(`createGroup`/`updateGroup`/`saveBatch`)에 `boolean platformAdmin`을 전달하고, 비플랫폼 호출자가 잠금값을 바꾸면 403을 던진다. 프론트는 `isPlatformAdmin`을 Dashboard → Page → Panel → `buildGroupColumns`로 내려 체크 컬럼 편집 가능 여부만 제어한다. DB 컬럼은 이미 있어 스키마 변경은 없다.

**Tech Stack:** Spring Boot/eGovFrame(Java 8, MyBatis, JUnit5/Mockito/AssertJ), React+TS+Vite, F1Grid, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-15-common-code-group-lock-admin-design.md` (선행: `2026-12-04-common-code-group-lock-design.md`)

## Global Constraints

- Java 8 호환 문법·API만 사용(`List.of`, `var`, `String.isBlank` 금지).
- DB 스키마 변경 없음. 따라서 SQL 마이그레이션·`db-schema.md` 갱신 불필요(결과 문서에 "컬럼 기존재, 스키마 변경 없음" 기록).
- 잠금값은 `'Y'`/`'N'`. 요청에서 `codeLockYn` 미전송(null)은 "변경 없음"이다(기존 클라이언트 호환). 대소문자는 대문자로 정규화하고 `'Y'` 외는 `'N'`.
- 비플랫폼 호출자가 현재값과 다른 잠금값을 보내면 `HttpStatus.FORBIDDEN`, 메시지 `"잠금 설정은 플랫폼 관리자만 변경할 수 있습니다."`. 현재값과 같으면 무시.
- 이미 잠긴 그룹의 구조 변경(그룹코드·상위그룹·사용여부) 409 규칙(`"잠긴 공통코드 그룹은 변경할 수 없습니다."`)은 유지한다. 잠금 해제와 구조 변경을 같은 요청에 보내도 409.
- 신규 그룹 생성 시 잠금 기본 `'N'`. 비플랫폼이 `'Y'`로 생성하면 403.
- 화면: 플랫폼 관리자는 체크 편집 가능, 그 외는 읽기 전용 체크 표시. 컬럼 헤더명 `잠금`.
- 플랫폼 관리자 판별: 백엔드 `PlatformAdminGuard.isPlatformAdmin(user)`, 프론트 기존 `isPlatformAdmin` prop(`DashboardPage.tsx:1164`와 동일 의미).
- 문서: 결과 문서는 `docs/result/20261215/common-code-group-lock-admin/`(영문 소문자·하이픈 경로, 스크린샷 포함), 계획·사양은 `docs/plan/20261215`, `docs/spec/20261215`에 기존 파일명 규칙으로 작성.
- 커밋은 사용자가 요청할 때만 한다. 결과 문서에 복사용 커밋 제목·내용을 기록한다.

## Review Focus

- 비플랫폼 사용자가 일괄 저장(save-batch) API로 `codeLockYn:"Y"`를 보낸다 → 403, 그룹 미변경(단건 API만 막고 batch 우회 금지).
- 소문자 `"y"`, 공백 `" Y "`, `""`를 보낸다 → 정규화(`"y"`→Y, `""`·그 외→N)하되, 비플랫폼은 정규화 결과가 현재값과 같을 때만 통과.
- 같은 batch에서 신규 그룹 + 잠금 + 그 그룹의 신규 상세코드 추가 → 신규 그룹은 생성 시점 잠금이므로 상세코드 추가가 막히지 않는지(잠금은 상세 추가보다 나중에 적용될 필요 없음 — 플랫폼 관리자 신규 잠금 그룹 생성 후 같은 batch 상세 추가는 기존 `rejectIfLocked` 때문에 409가 될 수 있음을 테스트로 고정하고 결과 문서에 기록).
- 잠긴 그룹 잠금 해제 + 그룹명 변경 → 통과, 잠금 해제 + 사용여부 변경 → 409.
- 프론트 저장 payload에서 비플랫폼 사용자는 `codeLockYn`을 보내지 않는다(불필요한 403 방지).

---

### Task 1: 백엔드 서비스 — 잠금 변경 허용과 플랫폼 관리자 검증

**Files:**
- Modify: `backend/src/main/java/egovframework/let/co/master/commoncode/domain/model/CommonCodeGroupSaveRequestVO.java` (필드 추가)
- Modify: `backend/src/main/java/egovframework/let/co/master/commoncode/domain/model/CommonCodeGroupChangeVO.java` (필드 추가)
- Modify: `backend/src/main/java/egovframework/let/co/master/commoncode/domain/model/CommonCodeGroupVO.java:44` (설명 주석에서 "변경할 수 없다" 문구 갱신)
- Modify: `backend/src/main/java/egovframework/let/co/master/commoncode/service/CommonCodeGroupService.java`, `.../service/impl/CommonCodeGroupServiceImpl.java:71,98`
- Modify: `backend/src/main/resources/egovframework/mapper/let/co/master/commoncode/CommonCodeGroup_SQL_postgresql.xml` (`insertGroup` 92행, `updateGroup` 119행)
- Test: `backend/src/test/java/egovframework/let/co/master/commoncode/service/impl/CommonCodeGroupServiceImplLockTest.java`, `.../mapper/CommonCodeMapperJdbcTypeTest.java:36-41`

**Interfaces:**
- Produces:
  - `CommonCodeGroupSaveRequestVO.codeLockYn: String` (getter/setter, lombok)
  - `CommonCodeGroupChangeVO.codeLockYn: String`
  - `CommonCodeGroupService.createGroup(Long tenantId, CommonCodeGroupSaveRequestVO payload, boolean platformAdmin)`
  - `CommonCodeGroupService.updateGroup(Long tenantId, Long groupId, CommonCodeGroupSaveRequestVO payload, boolean platformAdmin)`
  - 서비스가 DAO 파라미터 맵에 `"codeLockYn"`(`"Y"`/`"N"`)을 넣는다. update에서 payload 값이 null이면 기존값을 넣는다.

- [ ] **Step 1: 실패하는 테스트 작성** — `CommonCodeGroupServiceImplLockTest`에서 기존 `updateGroupNeverWritesCodeLockYn`·`createGroupNeverWritesCodeLockYn`을 삭제하고 아래 테스트로 교체한다. 기존 테스트의 `service.updateGroup(1L, 10L, p)`/`createGroup(1L, p)` 호출은 `, false`를 붙여 새 시그니처로 맞춘다. 테스트명과 단정:
  - `platformAdminCanLockUnlockedGroup`: 기존 그룹 `codeLockYn="N"`, payload `codeLockYn="Y"`, `platformAdmin=true` → `updateGroup` DAO 맵 `codeLockYn == "Y"`.
  - `platformAdminCanUnlockLockedGroupWithRename`: 기존 `"Y"`, payload `codeLockYn="N"`, 같은 코드·사용여부, 이름 변경 → DAO 맵 `codeLockYn == "N"`.
  - `unlockPlusUseAtChangeIsStillConflict`: 기존 `"Y"`, payload `codeLockYn="N"`, `useAt="N"`, admin → `assertConflict`, `updateGroup` never.
  - `nonAdminChangingLockIsForbidden`: 기존 `"N"`, payload `"Y"`, `platformAdmin=false` → `ResponseStatusException` 상태 `FORBIDDEN`, reason `"잠금 설정은 플랫폼 관리자만 변경할 수 있습니다."`, `updateGroup` never.
  - `nonAdminSendingSameLockValueIsAllowed`: 기존 `"Y"`, payload `"y"`, nonAdmin, 이름만 변경 → 통과, DAO 맵 `codeLockYn == "Y"`.
  - `nonAdminOmittedLockKeepsExisting`: 기존 `"Y"`, payload null → DAO 맵 `codeLockYn == "Y"`.
  - `createGroupDefaultsLockToN`: payload null, nonAdmin → insert 맵 `codeLockYn == "N"`.
  - `adminCanCreateLockedGroup`: payload `"Y"`, admin → insert 맵 `"Y"`; nonAdmin이면 403.
  - `CommonCodeMapperJdbcTypeTest`의 `code_lock_yn` 단정(36-41행)을 새 XML에 맞게 수정: `#{codeLockYn}`이 insert/update에 존재, 조회용 `g.code_lock_yn` 2회 유지.

- [ ] **Step 2: 실패 확인** — Run: `scripts/test-backend.sh -Dtest=CommonCodeGroupServiceImplLockTest,CommonCodeMapperJdbcTypeTest` — Expected: 컴파일 오류/FAIL(새 시그니처·필드 없음).

- [ ] **Step 3: 구현**
  - VO 두 곳에 `@Schema(description = "코드 잠금 여부(Y/N). 플랫폼 관리자만 변경할 수 있다") private String codeLockYn;`.
  - `CommonCodeGroupServiceImpl`: `private String resolveLockYn(CommonCodeGroupVO existingOrNull, CommonCodeGroupSaveRequestVO payload, boolean platformAdmin)` — payload null이면 existing 값(없으면 `"N"`), 아니면 `trim().toUpperCase()`가 `"Y"`면 `"Y"` 아니면 `"N"`. 결과가 현재값(신규는 `"N"`)과 다른데 `!platformAdmin`이면 FORBIDDEN 던짐. `updateGroup`은 기존 구조 변경 409 검사(`isLocked(existing)`) **이후**가 아니라 **이전/무관**하게 이 검증을 호출하되 순서는 잠금 검증 → 구조 409 순서로 한다. DAO 맵에 `codeLockYn` 추가. `rejectIfLockedStructureChanged`는 변경하지 않는다.
  - Mapper XML: `insertGroup` 컬럼·값에 `code_lock_yn` / `#{codeLockYn}`, `updateGroup` SET에 `code_lock_yn = #{codeLockYn}` 추가(조회부 `g.code_lock_yn`은 그대로).
  - 인터페이스 시그니처 변경. 구현은 위 Interfaces 그대로.

- [ ] **Step 4: 통과 확인** — Run: 같은 명령 — Expected: PASS.

---

### Task 2: 백엔드 일괄 저장·컨트롤러 연결

**Files:**
- Modify: `.../service/CommonCodeBatchService.java:8`, `.../service/impl/CommonCodeBatchServiceImpl.java:50-80,148-160`
- Modify: `.../controller/CommonCodeGroupApiController.java:63-80, 112-142` (create/update/save-batch 모두 `PlatformAdminGuard.isPlatformAdmin(user)` 전달)
- Test: `.../service/impl/CommonCodeBatchServiceImplTest.java`, `CommonCodeBatchServiceImplLockTest.java`, `.../controller/CommonCodeApiControllerTest.java`

**Interfaces:**
- Consumes: Task 1의 `createGroup/updateGroup(..., boolean platformAdmin)`, `CommonCodeGroupChangeVO.codeLockYn`.
- Produces: `CommonCodeBatchService.saveBatch(Long tenantId, CommonCodeBatchSaveRequestVO payload, boolean platformAdmin)`. `toGroupPayload`가 `payload.setCodeLockYn(row.getCodeLockYn())`를 복사한다.

- [ ] **Step 1: 실패하는 테스트** —
  - `CommonCodeBatchServiceImplTest`: `saveBatchPassesPlatformAdminFlagAndLockValueToGroupService` — admin=true, 수정 행 `codeLockYn="Y"` → `commonCodeGroupService.updateGroup(eq(1L), eq(10L), argThat(p -> "Y".equals(p.getCodeLockYn())), eq(true))` 호출. 기존 `saveBatch(1L, payload)` 호출은 `, false` 추가.
  - `CommonCodeApiControllerTest`: `saveBatchPassesPlatformAdminFlag` — `roleCode="PLATFORM_ADMIN"` 사용자는 `saveBatch(eq(1L), any(), eq(true))`, 일반 사용자는 `eq(false)`로 검증(기존 `saveBatch(eq(1L), any())` stub·verify 5곳 갱신). `createGroup`/`updateGroup`도 같은 플래그 전달 검증.
  - `CommonCodeBatchServiceImplLockTest`(Review Focus): nonAdmin이 batch로 `codeLockYn="Y"` 수정 행 → `ResponseStatusException` FORBIDDEN. 단위 테스트에서 group service가 mock이면 컨트롤러→서비스 관통을 대신해 `CommonCodeGroupServiceImplLockTest`에서 이미 403을 보증하므로, 이 파일에는 "신규 잠금 그룹 + 같은 batch 상세 추가"의 실제 동작(기존 `rejectIfLocked`에 의한 409)을 고정하는 테스트를 추가한다.

- [ ] **Step 2: 실패 확인** — Run: `scripts/test-backend.sh -Dtest='CommonCodeBatchServiceImpl*Test,CommonCodeApiControllerTest'` — Expected: 컴파일 오류/FAIL.

- [ ] **Step 3: 구현** — 시그니처 변경과 컨트롤러 전달만. `user`는 `@AuthenticationPrincipal LoginVO`이므로 `PlatformAdminGuard.isPlatformAdmin(user)`로 계산(import `egovframework.let.system.protection.PlatformAdminGuard`).

- [ ] **Step 4: 통과 확인 + 전체 공통코드 테스트** — Run: `scripts/test-backend.sh -Dtest='CommonCode*Test'` — Expected: PASS. 이어서 `scripts/build-backend.sh`로 컴파일 확인, Java 8 API 사용이 없는지 변경 파일을 눈으로 점검.

---

### Task 3: 프론트엔드 — 잠금 체크 컬럼과 저장 payload

**Files:**
- Modify: `frontend/src/pages/co/master/common-code/data/commonCodeManagementGrid.ts:172-210` (`buildGroupColumns`), `LOCKED_GROUP_NOTICE`(18행)
- Modify: `frontend/src/pages/co/master/common-code/services/commonCodeManagement.service.ts:82-89,178-194` (`withoutCodeLock` → 플랫폼 여부에 따라 유지)
- Modify: `frontend/src/pages/co/master/common-code/components/CommonCodeManagementPanel.tsx:55(props),519,659`, `.../CommonCodeManagementPage.tsx:48-68,317,453`, `frontend/src/pages/dashboard/components/DashboardContent.tsx:598`
- Test: `frontend/tests/common-code-group-lock.test.ts`, `frontend/tests/common-code-management.service.test.ts`, `frontend/tests/common-code-management-page.test.tsx`

**Interfaces:**
- Produces:
  - `buildGroupColumns(moduleOptions: CommonCodeModuleOption[] = [], options: { canEditLock?: boolean } = {}): F1GridColumn<CommonCodeGroupRow>[]` — 마지막에 `{ field: 'codeLockYn', headerName: '잠금', type: 'checkbox', align: 'center', width: 80, editable: options.canEditLock === true, onValueChange: (_row, checked) => ({ codeLockYn: checked ? 'Y' : 'N' }), search: { hidden: true } }`(창고관리 `warehouseGridData.ts:48-64` 패턴).
  - `buildCommonCodeBatchPayload(payload, options?: { includeCodeLock?: boolean })` — 기본값(생략)은 `codeLockYn`을 제거(기존 동작 유지). `includeCodeLock: true`이면 그룹 행에 `codeLockYn`을 유지.
  - `CommonCodeManagementPage`·`CommonCodeManagementPanel` props에 `isPlatformAdmin?: boolean`(기본 false). DashboardContent가 기존 `isPlatformAdmin`을 전달.

- [ ] **Step 1: 실패하는 테스트**
  - `common-code-group-lock.test.ts`: `buildGroupColumns` 결과에서 `field==='codeLockYn'` 컬럼 `type==='checkbox'`, 헤더 `잠금`; `canEditLock:true`면 `editable===true`, 생략/false면 `editable===false`. `onValueChange`가 `true→{codeLockYn:'Y'}`, `false→{codeLockYn:'N'}`.
  - `common-code-management.service.test.ts`: 옵션 없이 호출하면 그룹 행에 `codeLockYn` 없음(기존 테스트 유지); `{includeCodeLock:true}`이면 `updatedRows[0].codeLockYn === 'Y'` 유지.
  - `common-code-management-page.test.tsx`: `isPlatformAdmin` 미전달 시 `잠금` 체크가 편집 불가, 전달 시 체크 변경 후 저장하면 `saveCommonCodeBatch`가 `codeLockYn:'Y'`를 포함해 호출됨(기존 모킹 패턴 따름).

- [ ] **Step 2: 실패 확인** — Run: `scripts/test-frontend.sh tests/common-code-group-lock.test.ts tests/common-code-management.service.test.ts tests/common-code-management-page.test.tsx` — Expected: FAIL.

- [ ] **Step 3: 구현** — 위 Interfaces대로. 패널은 `buildGroupColumns(moduleOptions, { canEditLock: isPlatformAdmin })`, `buildCommonCodeBatchPayload(..., { includeCodeLock: isPlatformAdmin })`. 잠긴 그룹 안내 문구(`LOCKED_GROUP_NOTICE`)는 플랫폼 관리자에게 "잠금은 잠금 컬럼에서 해제할 수 있습니다" 취지가 필요하면 기존 문구 뒤에 덧붙이되, 문구를 바꾸면 해당 단정 테스트를 함께 갱신한다. 신규 그룹 행 기본값 `codeLockYn: 'N'`(패널 118행)은 유지.

- [ ] **Step 4: 통과 확인** — Run: 같은 명령 — Expected: PASS. 이어서 `scripts/build-frontend.sh`(tsc 포함)와 `scripts/test-frontend.sh tests/common-code*.test.*` — Expected: 오류 없음.

---

### Task 4: 문서·브라우저 검증·결과 기록

**Files:**
- Create: `docs/plan/20261215/20261215_NNN_공통코드그룹잠금_관리자설정_계획서.md`, `docs/spec/20261215/20261215_NNN_공통코드그룹잠금_관리자설정_상세사양서.md` (NNN은 해당 폴더의 다음 번호)
- Modify: `docs/spec/20261204/20261204_005_공통코드그룹잠금_상세사양서.md` ("화면·API로 변경 불가" 문구를 "플랫폼 관리자만 화면·API로 변경 가능"으로 갱신하고 새 사양서 링크)
- Create: `docs/result/20261215/common-code-group-lock-admin/result.md` + `screenshots/`
- Modify: `PROGRESS.md`

- [ ] **Step 1: 브라우저 확인** — `scripts/restart-backend.sh` 후 `http://127.0.0.1:4173`(`npm run dev -- --strictPort`)에서 플랫폼 관리자·일반 사용자 각각 공통코드 관리를 열어 잠금 체크 편집 가능/읽기 전용, 저장 후 재조회 값, 잠금 그룹의 코드 읽기 전용 전환을 확인하고 스크린샷 저장(1280px, 375px). 띄운 dev 서버는 종료하고 포트 해제를 확인.
- [ ] **Step 2: 문서 작성** — 위 계획·사양(설계 문서 내용 기반, 검증 기준은 Review Focus 포함), 결과 문서(작업 범위, 변경 파일, 실행한 테스트와 결과, "DB 변경 없음", DB MCP는 `s-erp_central` 읽기 전용으로 `tb_common_code_group.code_lock_yn` 컬럼 존재를 `describe_table`로 확인한 근거, 복사용 커밋 제목·내용), `PROGRESS.md` 갱신.
- [ ] **Step 3: 최종 검증** — Run: `scripts/test-backend.sh -Dtest='CommonCode*Test'`, `scripts/test-frontend.sh tests/common-code*`, `npm run ci:rules`(frontend) — Expected: 모두 PASS.

---

## Self-Review

- 스펙 커버리지: 체크 컬럼·플랫폼 전용 편집(Task 3), 서버 403(Task 1·2), 잠금 해제+구조 변경 409 유지(Task 1), 신규 생성 잠금·기본 N(Task 1), 일반 사용자 읽기 전용 표시(Task 3), 문서·스크린샷(Task 4). 변경이력 레이블은 공통코드 그룹이 `ChangeDoc` 대상이 아니라 제외(스펙 6번의 조건부 항목).
- 타입 일관성: `codeLockYn`(String Y/N), `platformAdmin`(boolean), `canEditLock`/`includeCodeLock`(프론트 옵션) 명칭을 Task 간 통일.
- 비율: 계획은 시그니처·테스트명·단정 위주이며 구현 본문은 쓰지 않음.
