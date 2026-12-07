# Work Standard Formula Tree (Part 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The formula tab becomes a tree grid with a BOM 구분 common code (구매품/반제품), read-only one-level children for 반제품 rows, 소모공정/유효기간 removed, and a save rule that the top-level 함량 total is exactly 100%.

**Architecture:** A new read-only endpoint returns the latest revision's formula rows for a material. The formula tab fetches children when a row is 반제품 with a material, injects them as read-only child rows (collapsed), and never sends them on save. The server validates BOM 구분, the 100% total and (full-depth) circular references. Formula-row columns `consume_process`, `valid_from`, `valid_to` stay in the DB and are dropped from API, UI and write SQL (same approach as Part 2).

**Tech Stack:** React + TypeScript + F1Tree (`shared/components/f1-grid`), Vitest; Spring Boot / eGovFrame (Java 8), MyBatis XML, PostgreSQL.

**Spec:** [2026-12-07-work-standard-formula-tree-design.md](../specs/2026-12-07-work-standard-formula-tree-design.md); parent [2026-12-04-work-standard-revision-design.md](../specs/2026-12-04-work-standard-revision-design.md) Part 3. Dated docs: `docs/directions|plan|spec/20261207/20261207_001_작업표준서_배합비트리_*.md`.

## Global Constraints

- Java 8 only (no `List.of`, `var`, `String.isBlank`); verify with `javac --release 8` style check per backend/AGENTS.md.
- Top-level rows only are saved. Child rows are never in the request, grid change set, dirty state or history snapshot.
- BOM 구분 codes: `PURCHASE` (default, label 구매품), `SEMI` (label 반제품); common-code group `WORK_STANDARD_BOM_TYPE`, per tenant.
- Total of top-level `contentPercent` must equal 100 exactly (`BigDecimal.compareTo`); 품규 (`itemKind = 'child'`) sends no formula rows and is exempt; an empty formula for a non-child item is rejected.
- Messages (client and server identical): `배합비 함량 합계는 100%여야 합니다. (현재 {total}%)`, `순환 참조되는 반제품은 배합비에 추가할 수 없습니다.`, `배합비 BOM구분을 확인해 주세요.` (unknown/inactive BOM code)
- Display depth is one level: children that are 반제품 are shown but not expandable. Circular-reference rejection runs over the full depth.
- Do not change `F1Tree` or any shared component. No data migration of old `bom_type` values. Do not run SQL against the business DB; the read-only MCP is evidence only.
- New SQL goes in both `docs/database/20261207/` and `backend/DATABASE/20261207/` (`_001` seed, `_001` change `.md`, `_001_rollback.sql`), and `docs/database/db-schema.md` is updated. No credentials or tenant rows in docs, tests or chat.
- No commits unless the user asks. Result doc `docs/result/20261207/work-standard-formula-tree/result.md` with commit title/content text.

## Review Focus

- A user typed 99.99 or 100.01 total, or rows summing to 100 only because a read-only child row was counted: top-level only, exact compare.
- A 반제품 row whose material has no work standard, or whose latest revision has an empty formula: no children, no error, 원료풀기 disabled.
- Switching a row from 반제품 back to 구매품, changing its material, or deleting it: children disappear, 원료풀기 cleared, page not dirty from the children themselves.
- A→B→A cycles (B's latest formula contains A as 반제품) on create, update and revise: rejected with the cycle message; a material referencing itself is rejected.
- Rows saved before this change (old `bom_type` text such as `주원료`, empty formula): opening them must not crash; saving them requires a valid BOM 구분 and a 100% total.

## File Structure

- Backend: `WorkStandardController` (new GET), `WorkStandardService`/`WorkStandardServiceImpl` (validation, new read method), `WorkStandardDAO`/`DAOImpl` + `WorkStandard_SQL_postgresql.xml` (write SQL, any new select), `WorkStandardFormulaVO`, `WorkStandardRequestVO`; tests in `WorkStandardServiceImplTest`, `WorkStandardControllerTest`, `WorkStandardMapperContractTest`.
- Frontend (`frontend/src/pages/co/work-standard`): `components/WorkStandardFormulaTab.tsx` (F1Tree, children), `data/workStandardFormula.ts` (columns/rows), `services/workStandard.service.ts` + `workStandardApi.ts` (API), `services/workStandardRules.ts` (validation), `types/workStandard.types.ts`, `data/workStandard.data.ts` (options/mock), `hooks/useWorkStandardEditor.ts` (BOM options from common code); tests under `frontend/tests/work-standard-*.test.ts(x)`.
- Docs/DB: as in Global Constraints, plus F1-Grid docs only if F1 behavior is touched (it must not be).

---

### Task 1: BOM 구분 common-code seed and schema docs

**Files:**
- Create: `docs/database/20261207/20261207_001_seed_work_standard_bom_type.sql`, `..._001_change_work_standard_bom_type.md`, `..._001_rollback.sql` and the same three under `backend/DATABASE/20261207/`
- Modify: `docs/database/db-schema.md` (formula table `bom_type` comment and the common-code list)

**Interfaces:**
- Produces: group `WORK_STANDARD_BOM_TYPE` with items `PURCHASE`(구매품, sort 10), `SEMI`(반제품, sort 20), per tenant via `:'target_tenant_id'`, guarded and idempotent exactly like `20261203_004_seed_work_standard_common_codes.sql`.

- [ ] **Step 1: Confirm the contract with the read-only MCP**: `list_tables` shows `tb_common_code_group`/`tb_common_code_item`; `describe_table` on both; one limited `query_readonly` for whether group `WORK_STANDARD_BOM_TYPE` already exists (counts only; record no tenant rows). If the MCP fails, write that into the result doc as unconfirmed.
- [ ] **Step 2: Write the seed SQL** by copying the structure of the 20261203_004 change-type seed (tenant guard, group guard, item conflict guard, `ON CONFLICT DO NOTHING`), without the `CHANGE_DOC_TYPE` part.
- [ ] **Step 3: Write the rollback** (delete items then group for the target tenant only when no formula row references them is not required; document that rows keep their text) and the change `.md` (date, content, target tables, impact, rollback).
- [ ] **Step 4: Update `db-schema.md`**, copy files to both folders, verify the two folders are identical (`diff -r`).

### Task 2: Backend validation, write SQL and field removal

**Files:**
- Modify: `WorkStandardServiceImpl.validateFormulas` (+ new private helpers), `WorkStandardRequestVO.FormulaRow`, `WorkStandardFormulaVO`, `WorkStandard_SQL_postgresql.xml` (formula result map, select, insert, upsert SET and `IS DISTINCT FROM`), copy path around `WorkStandardServiceImpl` line ~827 (revision copy)
- Test: `WorkStandardServiceImplTest`, `WorkStandardMapperContractTest`

**Interfaces:**
- Produces: `validateFormulas(Long tenantId, List<FormulaRow> rows, String itemKind, Long rootMaterialId)` (new fourth parameter used by the cycle check); `private Set<Long> findCircularMaterials(...)` not required, any private shape is fine.
- Consumes: Task 1 group code constant `BOM_TYPE_GROUP = "WORK_STANDARD_BOM_TYPE"` checked with the existing `activeCommonCode(tenantId, group, code)`.

- [ ] **Step 1: Write failing service tests** (names and assertions):
  - `rejectsFormulaTotalNotExactlyHundred`: totals 99.99 and 100.01 throw `IllegalArgumentException` with message starting `배합비 함량 합계는 100%여야 합니다.`; exactly 100 (two rows 60 + 40) passes.
  - `rejectsEmptyFormulaForNonChildItem` and `allowsEmptyFormulaForChildItem` (child with `[]` passes, child with rows still throws `품규 자체 배합비는 저장할 수 없습니다.`).
  - `rejectsUnknownBomType`: `bomType` of `주원료` throws; `PURCHASE` and `SEMI` pass (`activeCommonCode` stubbed).
  - `rejectsCircularSemiReference`: root material 1, row material 2 with `SEMI`, latest work standard of material 2 has a `SEMI` row with material 1 → message `순환 참조되는 반제품은 배합비에 추가할 수 없습니다.`; a self reference (row material equals root) is rejected the same way; a chain without the root passes.
  - `ignoresConsumeProcessAndValidityFields`: request VO no longer has them (compile-level) and the mapper test below covers SQL.
- [ ] **Step 2: Run** `cd backend && mvn -q -Dtest=WorkStandardServiceImplTest test`; expect the new tests FAIL.
- [ ] **Step 3: Implement** in `validateFormulas`: after the row loop require `contentTotal.compareTo(new BigDecimal("100")) == 0` for non-child items (empty list included) and the messages above; validate `bomType` ∈ {`PURCHASE`,`SEMI`} through `activeCommonCode`; for every `SEMI` row walk the latest work standard of that material (`selectWorkStandardHeaderByMaterialId` then `selectFormulaRows`) depth-first with a visited set, rejecting when `rootMaterialId` is reached. Callers (create, update, revise) pass the item's material id. Remove `consumeProcess`, `validFrom`, `validTo` from the request VO, formula VO and the validation.
- [ ] **Step 4: Mapper contract test**: extend `WorkStandardMapperContractTest` with `formulaWritesOmitRemovedColumns`: the formula INSERT column list, `ON CONFLICT ... SET` and the `IS DISTINCT FROM` tuple contain none of `consume_process`, `valid_from`, `valid_to`, and the select no longer maps them. Edit the XML so it passes (the DB defaults/nullability apply).
- [ ] **Step 5: Run** `mvn -q test`; expect PASS. Fix existing tests whose fixtures use totals other than 100 (including the Postgres integration fixtures `WORK_STANDARD_TEST_*`, edit only, do not run).

### Task 3: Backend read endpoint for latest-revision children

**Files:**
- Modify: `WorkStandardController`, `WorkStandardService`, `WorkStandardServiceImpl`; reuse `selectWorkStandardHeaderByMaterialId` and `selectFormulaRows`
- Test: `WorkStandardControllerTest`, `WorkStandardServiceImplTest`

**Interfaces:**
- Produces: `GET /api/v1/co/master/work-standard/semi-formula?materialId={id}` returning the project's usual `ResultVO` wrapping `List<WorkStandardFormulaVO>` (fields `formulaDetailId, inputOrder, materialId, materialCode, materialName, materialSpec, unit, contentPercent, bomType`), ordered by `sort_seq`, empty list when the material has no work standard. Service method `List<WorkStandardFormulaVO> getLatestFormula(Long tenantId, Long materialId)`.
- Declared before the `/{workStandardId}` mapping so the literal path wins.

- [ ] **Step 1: Failing tests**: service returns the latest revision's rows (two revisions stubbed, only the latest rows returned), empty list for no work standard, invalid `materialId` (null, 0) → `IllegalArgumentException` → 400 through the existing handler; controller test asserts tenant is taken from the session like the neighbouring endpoints and the response shape.
- [ ] **Step 2: Run** the two test classes; expect FAIL.
- [ ] **Step 3: Implement** controller + service (read-only, no transaction write, same permission model as `GET /{workStandardId}`).
- [ ] **Step 4: Run** the two test classes; expect PASS.

### Task 4: Frontend contract, rules and options

**Files:**
- Modify: `types/workStandard.types.ts` (drop `consumeProcess`, `validFrom`, `validTo` from formula row/save row/record; add `parentRowId?: string`, `readOnly?: boolean` to the UI formula row), `services/workStandard.service.ts` (mapping and `toSaveRequest`, new `fetchSemiFormula(materialId)` in `workStandardApi.ts`), `services/workStandardRules.ts` (`validateWorkStandard`), `data/workStandard.data.ts` (replace `BOM_TYPE_OPTIONS` use for formula; keep sub-material options untouched for Part 4; update mock formula seeds to totals of 100), `hooks/useWorkStandardEditor.ts` (load `WORK_STANDARD_BOM_TYPE` options like the change-type options)
- Test: `frontend/tests/work-standard-rules.test.ts`, `frontend/tests/work-standard-service.test.ts`

**Interfaces:**
- Produces: `fetchSemiFormula(materialId: number): Promise<WorkStandardFormulaRow[]>` (rows with `readOnly: true`, `parentRowId` unset, mapped like `mapFormulaRow`); editor exposes `bomTypeOptions: F1GridOption[]`; save request formula rows never contain child rows, `consumeProcess`, `validFrom`, `validTo`.

- [ ] **Step 1: Failing tests**: rules — total 99.99 and 100.01 give `배합비 함량 합계는 100%여야 합니다. (현재 99.99%)`-style messages, exact 100 passes, empty formula fails for `single`/`group` and passes for `child`; read-only rows in the input are ignored by the total; service — `toSaveRequest` omits rows with `readOnly: true`, sends `bomType` code, and has no removed fields; `fetchSemiFormula` maps a response to read-only rows.
- [ ] **Step 2: Run** `cd frontend && npm run test -- tests/work-standard-rules.test.ts tests/work-standard-service.test.ts`; expect FAIL.
- [ ] **Step 3: Implement** the type, service, rules and editor option changes; keep the default BOM 구분 `PURCHASE` when creating a formula row.
- [ ] **Step 4: Run** the two files plus `npx tsc --noEmit`; expect PASS.

### Task 5: Formula tab as tree grid

**Files:**
- Modify: `components/WorkStandardFormulaTab.tsx`, `data/workStandardFormula.ts`; `create/WorkStandardCreatePage.tsx` and the status editor dialog only where they pass props
- Test: `frontend/tests/work-standard-formula-tree.test.tsx` (new), update `work-standard-formula-picker.test.tsx`, `work-standard-pages.test.tsx`

**Interfaces:**
- Consumes: Task 4 `fetchSemiFormula`, `bomTypeOptions`.
- Produces: `WorkStandardFormulaTab` props gain `bomTypeOptions: F1GridOption[]`; `createFormulaColumns({ disabled, bomTypeOptions, onOpenMaterialPicker })` with columns 투입순서, 원료코드, 원료명, 규격, 단위, 함량(%), BOM구분, 원료풀기; `createFormulaRow()` returns `bomType: 'PURCHASE'`; `resolveActiveFormulaRows` excludes read-only rows.

- [ ] **Step 1: Failing tests** (jsdom, fetch mocked): (a) columns no longer include 소모공정 or 유효기간; (b) a row set to 반제품 with a material fetches children once and renders them as collapsed read-only child rows with a 읽기 전용 marker, and expanding shows them; (c) a child that is 반제품 has no expander; (d) changing to 구매품, changing the material or deleting the row removes the children and clears 원료풀기; (e) children are not in `onRowsChange` rows and the page is not dirty from injecting them; (f) 원료풀기 is disabled for 구매품 and for 반제품 whose fetch returned no rows; (g) a fetch failure shows an inline `Alert` in the tab and does not block editing.
- [ ] **Step 2: Run** the new test file; expect FAIL.
- [ ] **Step 3: Implement** with `F1Tree` (`parentKey: 'parentRowId'`, `treeColumn: 'materialName'`, `defaultExpanded` as an empty id list so children start collapsed). Keep children in tab state keyed by parent row id, merge them into the `rows` prop for the tree only, strip them in `handleChangesChange`/`onRowsChange`, and ignore stale fetch responses (compare a request token). Child cells are non-editable and excluded from selection, delete and duplicate (`isDeleteDisabled`).
- [ ] **Step 4: Run** the formula tests, `work-standard-pages.test.tsx` and `npx tsc --noEmit`; expect PASS. Fix existing page-test fixtures that assume totals other than 100.

### Task 6: Verification, docs and result

**Files:**
- Already written before implementation (AGENTS.md order): the dated direction, plan and spec under `docs/directions|plan|spec/20261207/20261207_001_작업표준서_배합비트리_*.md`. Update them if implementation changes a decision.
- Create: `docs/result/20261207/work-standard-formula-tree/result.md`
- Modify: `shared/components/change-history/changeFieldLabels.ts` only if it still lists the removed formula fields (remove them; add a test update)

- [ ] **Step 1: Full checks**: `cd backend && mvn -q test`; Java 8 compile check of changed classes; `cd frontend && npm run test -- tests/work-standard`, `npx tsc --noEmit`, `npm run build`, `npm run ci:rules`.
- [ ] **Step 2: Browser check** on `http://127.0.0.1:4173` (strict port) with the backend restarted: create a 반제품 formula, see collapsed children, expand, save a 100% total, try 99% and a cycle, screenshots at 375/768/1280 under `docs/result/20261207/work-standard-formula-tree/screenshots/`; stop any server you started.
- [ ] **Step 3: Write the result doc** (problem, changes, MCP evidence or failure reason, verification with real outputs, unverified items such as the real Postgres run, commit title/content text). Do not commit.
