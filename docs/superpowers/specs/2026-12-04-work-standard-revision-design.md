# Work Standard Revision Request Design

- Date: 2026-12-04
- Request: 작업표준서 수정요청 (기본정보 / 공정절차 / 배합비 / 부재료·셋트제품)
- Baseline: [Work Standard Persistence Design](2026-12-03-work-standard-persistence-design.md)

## Intent

The ERP replaces a legacy system. Later production-result registration must consume materials per process, and BOM-type handling must support semi-finished products. This change reshapes the work-standard data model and screens so that consumption can be derived from stored IDs rather than text.

## Size and order

A project. Four independently specified/implemented parts, in this order:

1. Basic info and version update (버전 갱신)
2. Process procedure and input materials (공정절차/투입원료)
3. Formula tree (배합비 트리 그리드)
4. Sub-materials / set products (부재료/셋트제품)

Part 2 precedes 3 because consumption links process input rows to formula rows.

## Goals / non-goals

Goals: requested field changes; ID-based process-input linkage ready for production-result consumption; semi-finished formula shown as read-only tree children.
Non-goals: building the production-result screen or actual stock consumption (later); production-order 원료풀기 (later); redefining 원료풀기 semantics beyond what is below; auto-following revisions of referenced semi-finished standards beyond "latest".

## Part 1 — Basic info and version update

- Add `work_standard_no` (작업표준서 번호): server-generated like 수주번호/출하번호, `WS-YYYYMMDD-NNNN` via existing `IdSequenceService`, read-only. Migration backfills it from current `management_no` values (which were auto-generated).
- `management_no` becomes 관리번호: user-entered, required, unique per tenant (existing constraint kept). Existing values are kept.
- Remove 품목유형 (`material_type_code`) from screen, request/response and header. DB column handling (drop vs. keep nullable) is the implementation spec's call; dropping needs rollback script.
- 변경구분: read-only, defaults to 신규등록 (`NEW`) on create; seeded from `WORK_STANDARD_CHANGE_TYPE` (already exists; verify per tenant, add missing).
- 버전 갱신 action: opens a dialog to choose 변경구분 (my call: excluding 신규등록) and enter 변경사유 (my call: optional text). It creates a new revision. Requires relaxing `revision = 1` CHECK and `(tenant_id, material_id)` uniqueness to include revision, plus a way to identify the latest revision. Change reason is stored on the header and shown in history.

## Part 2 — Process procedure and input materials

- Remove columns from the process grid: 항목, 박스, 수량, 면적, 작업시간, 방법, 장소, 설비, 용기. The user confirmed 수량/작업시간 are removed, so the earlier "number type" note is void. DB column handling (drop vs. keep with defaults) is the implementation spec's call; the `qty`/`work_minutes` integer CHECKs must not break saves once the UI stops sending them.
- 중요 checked → emphasize 작업설명 (style only; no new data).
- 투입원료 column is center-aligned.
- Replace the stored label string (`가 > 나 > 다`) with an ID link table `tb_co_work_standard_process_input_dt` (process row ↔ formula row, `sort_seq` preserves order). The display string is derived. Input-order labels remain a user-visible label, no longer a resolution key. No per-process split ratio: each formula row is linked to at most one process (validated).
- Consumption rule (for the future production-result feature, documented now): registering a process result consumes every linked formula row. If a linked row is a semi-finished product **and its 원료풀기 is checked**, the semi-finished product's own latest work-standard formula materials are also consumed, **one level only** (semi-finished rows inside it are not unpacked further; changed 2026-12-07 by the user). The work standard only stores this; consumption happens later at production-result registration. Unchecked → only the semi-finished item itself is consumed.

## Part 3 — Formula tree

- Use the tree grid. 소모공정 and 유효기간 FROM/TO columns removed (consume timing now comes from process input links).
- BOM 구분 is a common code group (seed required), default 구매품 (`PURCHASE`), 반제품 (`SEMI`) selectable; my call: seed just these two, extendable via common code.
- For a row with BOM 구분 = 반제품 whose material has a work standard, children are the **latest** revision's formula rows, shown read-only and expanded on demand. Nothing is copied or stored; nested semi-finished rows expand the same way. Saving rejects circular references.
- 원료풀기 stays on top-level rows; enabled only for 반제품 rows that have a work standard.

## Part 4 — Sub-materials / set products

- Remove 유효기간 from sub-materials. Add 소모공정 to set products.
- 소모공정 on sub-materials and set products is chosen from the process rows of the same work standard, stored as a reference to the process row (not text), so process-result registration can consume them.

## Approaches considered

- Process input: text string (rejected: breaks on label edits, needs parsing), ID link table (chosen), link table + split ratio (rejected: user confirmed no split inputs).
- Semi-finished children: latest reference (chosen by user), snapshot copy (rejected), revision-pinned reference (rejected by user; semi change propagates to parent).

## Constraints

Follow AGENTS.md: dated direction/plan/spec/result docs, Java 8, SQL + rollback in both `docs/database` and `backend/DATABASE`, `db-schema.md` update, DB MCP check before data-contract work, folder structure unchanged.

## Open items

1. Process-row references (Parts 2/4) depend on stable process row IDs across aggregate saves; the implementation spec must verify the current replace/update behavior.

## Left to the builder

Exact column/constraint names, API shapes, migration scripts, tree-grid component choice (existing F1Grid tree support), tests per part.
