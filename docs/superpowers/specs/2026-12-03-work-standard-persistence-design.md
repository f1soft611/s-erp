# Work Standard Persistence Design

- Date: 2026-12-03
- Request: [Work-standard task direction](../../directions/20261203/20261203_004_작업표준서_품목공정_전체저장_작업지시서.md)
- Related baseline: [Registration/status reconstruction direction](../../directions/20261202/20261202_004_작업표준서_등록_현황_재구성_작업지시서.md)

## Context and scope

The existing work-standard registration/status flow has frontend models and mock data. The current task supersedes the earlier direction to defer backend persistence: basic information and the process, formula, sub-material, and set-product rows must be saved and loaded through the backend. The user later clarified the exact basic-field order, generated document number, legacy formula columns, and process input-order selection. Copy and version-update/revision creation remain out of scope.

This design preserves the current registration/status organization and focuses on the eight requested changes. It does not add unrelated work-standard lifecycle, approval, printing, or master-data behavior.

## Existing contracts verified

- The shared material selection dialog supports an `allowedCodes` filter. It starts with no user-selected account filter and uses the caller's `allowedCodes` as the initial effective query filter. Pass `ITEM_TYPE` values `PRODUCT` and `SEMI` so product and semi-finished items are included by default.
- `ITEM_TYPE` currently contains `PRODUCT` (제품) and `SEMI` (반제품). `MATERIAL_TYPE` exists and supplies the current item-type options. The work-standard change group `WORK_STANDARD_CHANGE_TYPE` does not currently exist.
- The current mock screen has four change labels: 신규등록, 품질분석규격변경, 배합변경, 공정변경. Seed those same labels under `WORK_STANDARD_CHANGE_TYPE` with stable codes `NEW`, `QUALITY_ANALYSIS_SPEC_CHANGE`, `FORMULA_CHANGE`, and `PROCESS_CHANGE`.
- The existing employee picker returns employee identity options; selection stores user IDs rather than typed display names. Use it for all three assigned-person fields.
- The shared `DateEditor` supports text entry, calendar selection, disabled/required/error states, and a normalized date value. Use its outlined form variant for the work-standard date fields.
- DB MCP metadata confirms `tb_material_info` has `parent_at` and `parent_material_id`; `tb_process_group`, `tb_process`, and `tb_process_group_process` already represent workstations, processes, and their many-to-many relationship. The latest read-only `list_tables`/`describe_table` now shows all five work-standard aggregate tables; the current formula table has `process_name`, `input_qty`, `ratio`, `lot_input`, `substitute`, and `remark`, so it does not yet satisfy the newly requested legacy formula contract.

## Design

### Frontend

1. Order basic information as 작업표준서 번호, Revision No, 변경구분; 품목코드, 품목선택, 규격, 품목계정, 품목유형; 적용시작일, 적용종료일, 제정일자, 개정일자; 생산책임자, 담당연구원, 영업담당자. Rename the visible `관리번호` label to `작업표준서 번호`; do not accept it from the user. On create, issue a tenant/day-scoped number using the existing atomic `IdSequenceService`, with `WS-YYYYMMDD-NNNN` formatting, in the same transaction as the aggregate save. Preserve it on update and return it for display/reload.
2. Replace the work-standard-specific free-text/mock item selection path with the shared material selection dialog. Configure the initial account filter to `PRODUCT` and `SEMI`; map the selected item ID and master metadata into the header. Keep the requested filter as a default, not a new permanent restriction. Use a magnifying-glass icon for the item chooser.
3. Replace the `제품구분` hard-coded values with a `품목유형` select populated from `MATERIAL_TYPE`. Keep the code in the form state and use the common-code label for display.
4. Order detail tabs as 배합비, 공정절차, 부재료/셋트제품.
5. Restore the legacy formula columns: user-defined `투입순서` (text, accepting numeric labels or labels such as 가/나), 원료명, 함량(%), 소모공정, BOM구분, 원료풀기, and 유효기간 FROM/TO. Persist these typed values in the aggregate and schema. Formula input-order values must be nonempty and unique within a standard so the process chooser can resolve one value to one formula row.
6. Replace the process-group column with `작업장`. Make it read-only. Editing/choosing a process name opens a process-help dialog that selects a `tb_process_group_process` relationship, not only a process ID. This is required because one process may be mapped to multiple workstations. Store the selected mapping/workstation/process IDs and labels from the selected mapping.
7. Process `투입원료` opens a multi-select dialog containing formula rows with assigned input-order values, in formula-grid order. Display and persist the selected labels joined by ` > ` (for example `가 > 나 > 다`); update the options when formula rows change.
8. Use the existing employee picker for 생산책임자, 담당연구원, 영업담당자. Store `userId` values and render the selected employee name as a read-only display.
9. Use the shared custom date editor for 적용시작일, 적용종료일, 제정일자, and 개정일자. Keep the existing required/ordering rules and transfer dates in `YYYY-MM-DD` form.
10. Use a new F1Grid `textarea` editor for 공정 작업설명. Opt in to automatic multiline row sizing on that column only with `multiLineRows: true`; Enter inserts a newline and Ctrl+Enter commits. The entire affected row grows to show its content, while other rows and grids remain unchanged. A manually resized row retains the user's chosen height. Keep 공정 수량 and 작업시간(분) integer-only in the UI and backend validation/schema.
11. Keep the existing save UX: pending state, inline failure message, success toast, dirty-state reset, and refresh after successful save. Do not add copy or revision actions.

### Backend and persistence

Use the existing Spring/eGovFrame layering and one aggregate save operation:

1. The frontend submits the header and every detail collection in one request. The server generates the work-standard number on create, validates required fields, unique input-order labels, referenced material/user/process mapping IDs, tenant ownership, date ordering, integer process values, and detail values.
2. The service persists the header and replaces or updates its detail collections within one transaction. Any failure rolls back the header and all detail changes. After success, return or reload the saved aggregate so the UI reflects persisted values.
3. The aggregate comprises the header, process rows, formula rows, sub-material rows, and set-product rows. Keep relations normalized into header/detail tables using the repository's `tb_<module>_<business>_<kind>` naming convention; exact columns, keys, API route, and mapper statements are specified after the implementation plan and current database/API patterns are reviewed.
4. Persist item, user, workstation, process, and common-code identifiers as keys/codes; display names and labels are resolved for responses. The workstation-process mapping ID (or equivalent validated pair) must preserve which workstation was selected when a process is shared.
5. Add the common-code seed and schema change history to both `docs/database` and `backend/DATABASE` date folders, with rollback information and the corresponding `db-schema.md` update. Use the repository's tenant-aware and idempotent seed pattern.

### Errors and user feedback

- Invalid references or validation failures return the repository-standard API error; the form remains open with an inline error and preserves the user's edits.
- A database failure in any detail write rolls back the entire aggregate. The UI does not report success until the transaction completes.
- A failed initial lookup displays the existing page-level load/error state and offers retry; it must not silently fall back to mock data.

### Verification

- Frontend tests cover default product/semi-finished item filtering, common-code-backed item type/change type, read-only workstation values after process selection, employee-ID selection with no free text, date entry/calendar, and save/error/refresh behavior.
- Backend tests cover aggregate insert/update/reload, generated number format and sequence uniqueness, legacy formula round-trip, reference validation, and transaction rollback when a detail write fails.
- DB changes are reviewed against read-only MCP metadata; migration and rollback scripts are idempotent and dated.
- Verify the actual browser flow at 375px, 768px, and 1280px, including selection dialogs, date controls, full save, and reload.

## Self-review

- Scope is limited to the requested work-standard fields, selection flows, and full persistence. Copy and version-update behavior are explicitly excluded.
- The process relationship is explicit, avoiding ambiguity when a process belongs to more than one workstation.
- The new change-code group and its four values match existing mock labels; the `ITEM_TYPE` and `MATERIAL_TYPE` contracts were checked through the read-only database MCP.
- Detailed table columns, API path, and mapper shape remain intentionally part of the dated implementation specification after existing backend conventions are inspected; this design does not claim that those contracts already exist.
