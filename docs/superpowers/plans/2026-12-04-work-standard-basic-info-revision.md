# Work Standard Basic Info and Version Update Implementation Plan (Part 1 of 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the auto-issued 작업표준서 번호, turn `management_no` into a user-entered required 관리번호, remove 품목유형, make 변경구분 read-only, and implement 버전 갱신 (new revision with 변경구분 + 변경사유).

**Architecture:** Schema change first (new column, relaxed revision constraints, change reason), then backend header contract and a new revision endpoint, then the existing frontend editor/BasicInfo. The frontend already has a disabled 버전 개정 flow (`reviseFrom` in `useWorkStandardEditor.ts`) that saves a new header through the create path; this plan replaces it with a dialog + dedicated endpoint.

**Tech Stack:** Spring Boot / eGovFrame (Java 8), MyBatis XML (PostgreSQL), React + TypeScript + Vite, Vitest.

**Spec:** [2026-12-04-work-standard-revision-design.md](../specs/2026-12-04-work-standard-revision-design.md) (Part 1). Parts 2–4 get their own plans after this one ships.

## Global Constraints

- Java 8 only: no `List.of`, `Map.of`, `String.isBlank`, `var`, records.
- Table `tb_co_work_standard_hd`; API base `/api/v1/co/master/work-standard`.
- Number format `WS-YYYYMMDD-NNNN` via existing `IdSequenceService`, same transaction as the save; `work_standard_no` is never accepted from the client.
- Every DB change: SQL + `.md` + rollback in both `docs/database/20261204/` and `backend/DATABASE/20261204/`, identical files, number `20261204_004`; update `docs/database/db-schema.md`.
- Check current schema with `s-erp-postgresql-readonly` MCP (`list_tables`, `describe_table`) before writing SQL; record the evidence (or the failure) in the result doc. Never write credentials or tenant rows into docs.
- Do not create commits unless the user asks (AGENTS.md); no commit steps below.
- Visible labels: 작업표준서 번호, 관리번호, 변경구분, 변경사유, 버전 갱신. Documents under `docs/*/20261204/` with `YYYYMMDD_NNN_제목_문서유형.md` names; result/screenshots under `docs/result/20261204/work-standard-basic-info/` (ASCII paths).

## Review Focus

- Same 관리번호 entered twice in one tenant → conflict message, form stays open, edits kept.
- 관리번호 blank/whitespace-only → rejected on both client and server.
- 버전 갱신 with 변경구분 = 신규등록, empty, or an inactive code → rejected.
- Two simultaneous 버전 갱신 of the same standard → one succeeds, the other gets the stale-version conflict (uses `expectedUpdatedAt`).
- Revising a standard that is not the latest revision → rejected.
- Existing rows after migration: `work_standard_no` filled and unique, `management_no` unchanged, status list/search still finds them.

---

## File Structure

- Create `docs/database/20261204/20261204_004_*.{sql,md}` + rollback, mirrored in `backend/DATABASE/20261204/`.
- Modify backend: `WorkStandardHeaderVO`, `WorkStandardRequestVO`, `WorkStandardService(Impl)`, `WorkStandardDAO(Impl)`, `WorkStandardController`, `WorkStandard_SQL_postgresql.xml`.
- Modify frontend: `workStandard.types.ts`, `workStandard.service.ts`, `workStandardRules.ts`, `useWorkStandardEditor.ts`, `WorkStandardBasicInfo.tsx`, `WorkStandardCreatePage.tsx`, status columns/search, `shared/components/change-history/labels/workStandard.ts`; new `components/WorkStandardReviseDialog.tsx`.

### Task 1: Schema migration `20261204_004`

**Files:** Create the SQL, change-history md and rollback in both folders; Modify `docs/database/db-schema.md` (work-standard header section).

**Interfaces:**
- Produces: header columns `work_standard_no text NOT NULL` (`UNIQUE (tenant_id, work_standard_no)`), `change_reason text NOT NULL DEFAULT ''`; `management_no` stays `NOT NULL UNIQUE (tenant_id, management_no)`; `material_type_code` kept nullable and unused (my call: no data-losing drop); `revision` CHECK `(revision = 1)` replaced by `revision >= 1`; `UNIQUE (tenant_id, material_id)` replaced by `UNIQUE (tenant_id, material_id, revision)`.

- [ ] **Step 1:** Run MCP `list_tables` then `describe_table` for `tb_co_work_standard_hd`; copy constraint and index names (the existing names are needed to drop them) into the md.
- [ ] **Step 2:** Write idempotent SQL: add `work_standard_no` nullable, backfill `work_standard_no = management_no`, set NOT NULL, add unique; add `change_reason`; drop/replace the revision CHECK and the material unique constraint; add comments. Backfill and swaps in one transaction.
- [ ] **Step 3:** Write the rollback (restore constraints; fails with a clear message if a material already has revision > 1; drop the two new columns) and the md (date, change, table, impact, rollback possibility).
- [ ] **Step 4:** Apply to the isolated local test DB only, via `s-erp-postgresql-test-write` MCP after it confirms the target; verify with `describe_table`. If unavailable, state "not applied" in the result doc.

### Task 2: Backend header contract (번호/관리번호/품목유형/변경사유)

**Files:** Modify `WorkStandardHeaderVO`, `WorkStandardRequestVO`, `WorkStandardServiceImpl`, `WorkStandard_SQL_postgresql.xml`; Test `WorkStandardServiceImplTest`, `WorkStandardMapperContractTest`, `WorkStandardControllerTest`.

**Interfaces:**
- Produces: `WorkStandardHeaderVO.workStandardNo`, `.changeReason`; `WorkStandardRequestVO.managementNo` becomes a normal writable required field (remove the READ_ONLY JSON access), no `materialTypeCode`; response header includes `workStandardNo`, `managementNo`, `changeReason`, no `materialTypeCode/materialTypeName`.

- [ ] **Step 1: Failing tests** in `WorkStandardServiceImplTest`: `createWorkStandard_issuesWorkStandardNoAndStoresUserManagementNo` (header gets `WS-yyyyMMdd-0001`-style number from `IdSequenceService`, `managementNo` equals request value trimmed); `createWorkStandard_rejectsBlankManagementNo`; `createWorkStandard_duplicateManagementNo_throwsConflict` (DAO insert throws `DuplicateKeyException` on management_no → conflict "이미 사용 중인 관리번호입니다."); `updateWorkStandard_keepsWorkStandardNo_andUpdatesManagementNo`. Mapper contract test asserts the select/insert/update XML mention `work_standard_no`, `change_reason`, and no `material_type_code`.
- [ ] **Step 2:** Run `cd backend && mvn test -Dtest=WorkStandardServiceImplTest,WorkStandardMapperContractTest` → expect FAIL.
- [ ] **Step 3:** Implement: rename existing `generateWorkStandardNo` use to fill `workStandardNo`; `createHeader/updateHeader` take `managementNo` from the request (trim, required, max length per column) and keep `workStandardNo` on update; distinguish duplicate key on `management_no` vs `(material_id, revision)` by constraint name; drop `materialTypeCode` handling and `MATERIAL_TYPE_GROUP` validation; mapper result map, columns, insert, update, keyword search (include `work_standard_no`) follow.
- [ ] **Step 4:** Rerun the same command → PASS; also run `WorkStandardControllerTest`.

### Task 3: Backend 버전 갱신 (new revision)

**Files:** Modify `WorkStandardController`, `WorkStandardService(Impl)`, `WorkStandardDAO(Impl)`, mapper XML (latest-revision queries); Test `WorkStandardServiceImplTest`, `WorkStandardControllerTest`, `WorkStandardHttpTransactionPostgresIntegrationTest`.

**Interfaces:**
- Produces: `POST /api/v1/co/master/work-standard/{workStandardId}/revisions` body = `WorkStandardRequestVO` plus `changeReason` (String, optional), `changeType` ≠ `NEW`, `expectedUpdatedAt` of the base revision; returns `WorkStandardAggregateVO` of the new revision. `WorkStandardService.reviseWorkStandard(Long tenantId, Long actorId, Long baseWorkStandardId, WorkStandardRequestVO request)`.
- Behavior: base must be the latest revision of its material and match `expectedUpdatedAt`; new header gets `revision = base + 1`, new `work_standard_no`, requested `managementNo`, copies item kind/group refs, writes the submitted detail rows as new rows; the previous revision's `apply_end_dt` is closed to the day before the new `apply_start_dt` when it is open or later; whole operation in one transaction; `changeHistory.recordCreate` for the new row. `selectWorkStandardHeaderByMaterialId` and `latestOnly` (`h.revision = 1` today) return the latest revision per material.

- [ ] **Step 1: Failing tests:** `reviseWorkStandard_createsNextRevisionAndClosesPrevious`, `reviseWorkStandard_rejectsNewChangeType`, `reviseWorkStandard_rejectsNonLatestBase`, `reviseWorkStandard_staleExpectedUpdatedAt_throwsConflict`, `reviseWorkStandard_failureRollsBackNewRevision` (Postgres integration), controller test for the route and status codes; mapper test that `latestOnly` no longer hardcodes `revision = 1`.
- [ ] **Step 2:** Run `mvn test -Dtest=WorkStandardServiceImplTest,WorkStandardControllerTest` → FAIL.
- [ ] **Step 3:** Implement per the behavior above, reusing `validateRequest`, `validateDetailIds`, `writeDetails`; add `selectLatestRevision`-style DAO/mapper statements and `updatePreviousRevisionEndDate`. Group-source lookups that assume revision 1 (`WorkStandardServiceImpl` around the `source.setRevision/setLatestRevision` lines) must use the latest revision.
- [ ] **Step 4:** Run the three test classes; run `mvn test` for the whole backend once.

### Task 4: Frontend fields and 버전 갱신 dialog

**Files:** Modify `workStandard.types.ts` (add `workStandardNo`, `changeReason`; remove `materialTypeCode/productCategory`), `workStandard.service.ts` (header mapping and save request: send `managementNo`, drop `materialTypeCode`; add `reviseWorkStandard(id, request)`), `workStandardRules.ts`, `useWorkStandardEditor.ts`, `WorkStandardBasicInfo.tsx`, `WorkStandardCreatePage.tsx`, status columns/search, change-history labels; Create `components/WorkStandardReviseDialog.tsx`; Test `frontend/tests/work-standard-pages.test.tsx`, `work-standard-service.test.ts`, `work-standard-rules.test.ts`.

**Interfaces:**
- `WorkStandardReviseDialog` props: `{ open: boolean; options: F1GridOption[]; pending: boolean; error: string; onConfirm: (v: { changeTypeCode: string; changeReason: string }) => void; onClose: () => void }`; options exclude `NEW`.
- Hook: `reviseCurrent()` opens the dialog; confirm calls `reviseWorkStandard`, then shows success toast, reloads the new revision, resets dirty.

- [ ] **Step 1: Failing tests:** basic info shows 작업표준서 번호 (read-only) and an editable required 관리번호, no 품목유형 field; 변경구분 select is read-only and shows 신규등록 on create; save is blocked with "관리번호를 입력해 주세요." when empty; clicking 버전 갱신 opens a dialog whose 변경구분 list lacks 신규등록 and which has a 변경사유 field; confirming calls the revise service with `changeType` and `changeReason`; failure shows the inline error and keeps input; save request contains `managementNo` and no `materialTypeCode`.
- [ ] **Step 2:** Run `cd frontend && npm run test -- tests/work-standard-pages.test.tsx tests/work-standard-service.test.ts tests/work-standard-rules.test.ts` → FAIL.
- [ ] **Step 3:** Implement; reuse `TextField` `readOnlyProps` and existing dialog/confirm patterns; remove the old copy-through-create revise path (`previous`, `nextRevision` usage) once the dialog replaces it; keep copy behavior untouched.
- [ ] **Step 4:** Rerun the three test files → PASS; run `npm run test` and `npm run build`.

### Task 5: Documents, browser verification, result

**Files:** Create `docs/directions/20261204/`, `docs/plan/20261204/`, `docs/spec/20261204/` entries for this part (next free `NNN`), `docs/result/20261204/work-standard-basic-info/` result md + screenshots; update `frontend/src/pages/f1-grid-docs` only if F1-Grid behavior changed (not expected).

- [ ] **Step 1:** Write direction, plan, spec docs from this plan and the design (field table, API contract, SQL summary, verification criteria).
- [ ] **Step 2:** Run the app and verify in a browser at 375, 768, 1280 px: create with 관리번호, duplicate 관리번호 error, 버전 갱신 dialog, reload showing new revision; save screenshots to `screenshots/` (ASCII names).
- [ ] **Step 3:** Write the result doc: criteria checked against evidence, DB MCP evidence or failure reason, migration applied/not applied, and a short copy-ready commit title/body.

## Self-Review

- Spec coverage: 작업표준서 번호/관리번호/품목유형/변경구분/버전 갱신/변경사유 → Tasks 1–4; docs and DB history → Tasks 1, 5. Parts 2–4 are intentionally outside this plan.
- Calls I made, to confirm: `material_type_code` kept but unused (no drop); previous revision's end date auto-closed; 버전 갱신 is a dedicated endpoint.
- Risk: `selectWorkStandardHeaderByMaterialId` and group-source code assume one row per material; Task 3 must audit every caller (`grep selectWorkStandardHeaderByMaterialId`).
