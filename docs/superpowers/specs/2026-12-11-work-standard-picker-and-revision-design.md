# Work Standard Item Picker and Revision Design

Date: 2026-12-11

## Goal

Adjust work-standard registration item selection and save behavior without duplicating the shared material picker. Formula additions must support selecting multiple raw-material-account items at once; item replacement from an edited grid cell must remain single-select. Auxiliary-material and set-product pickers must filter by their corresponding item accounts. Set-product results retain the existing family/specification tree grouping while only product items are selectable.

Work-standard change categories must be selectable as checkboxes, allow multiple values, and persist when saved:

- Process change (`공정변경`)
- Formula change (`배합변경`)
- Auxiliary-material change (`부재료변경`)
- Set-product change (`셋트제품변경`)

These are common-code values in the existing `WORK_STANDARD_CHANGE_TYPE` group. Reuse the existing `PROCESS_CHANGE` and `FORMULA_CHANGE` values and add seed values for auxiliary-material and set-product changes. Preserve other existing group values and their current consumers.

Read-only PostgreSQL MCP metadata confirmed the `tb_common_code_group`, `tb_common_code_item`, and `tb_co_work_standard_hd` contracts. A count-only lookup found `FORMULA_CHANGE` and `PROCESS_CHANGE` in one active group; the requested auxiliary-material and set-product codes were not present in the active group result. No tenant identifiers or row data are included here.

An existing work standard with process-step or formula changes must be saved through version update, not an ordinary save.

## Existing Picker Capability

`MaterialSelectDialog` already supports `selectionMode="multiple"`. In that mode it presents checkboxes and returns the selected options as an array through `onApply`. Its default mode is single-select. The implementation therefore only needs to wire the existing modes and item-account filters to the work-standard entry points; it must not add another multi-select implementation to the shared picker.

## Interaction Design

### Formula

- Adding formula rows opens the shared picker in multiple-selection mode and filters by the raw-material item account.
- Applying selected items appends one formula row per selected item using the existing new-row defaults and ordering behavior.
- Editing the material in a formula cell opens the picker in its default single-selection mode and updates only that row.
- Inside the formula tab panel's top message region above the tree, show `제품 하위 배합비는 읽기 전용이며 저장되지 않습니다.`; do not use the page-wide message area or show it on unrelated tabs.

### Auxiliary materials

- The add flow uses the shared picker filtered to the auxiliary-material item account and keeps its existing add-selection cardinality.
- Editing a material cell opens the picker in single-selection mode and updates only that row.

### Set products

- The add flow uses the shared picker filtered to the product item account and keeps its existing add-selection cardinality.
- Family/specification tree grouping remains visible as context; only product-account items can be selected.
- Editing a set-product material cell opens the picker in single-selection mode and updates only that row.

The item-account codes and existing tree/ancestor handling must be reused from the picker contract rather than inferred from display labels.

## Change Categories and Persistence

- Load category labels and values from `WORK_STANDARD_CHANGE_TYPE`; do not hardcode the four labels as the source of truth. Use `PROCESS_CHANGE` and `FORMULA_CHANGE` already in the group and seed `SUB_MATERIAL_CHANGE` and `SET_PRODUCT_CHANGE`. Keep `NEW`, `QUALITY_ANALYSIS_SPEC_CHANGE`, and any other existing values and consumers intact.
- Expose the selected values as a list in the work-standard save/read contract. Keep existing single-code consumers compatible while the multi-value contract becomes authoritative.
- Persist every selected value for the specific work-standard revision. The current header contract has a singular `change_type_code`; add a normalized revision-detail relation (planned table name `tb_co_work_standard_change_type_dt`) rather than encoding multiple codes in a delimited string. Backfill existing header values into the relation and keep the legacy scalar populated for compatibility.
- On version update, require at least one category, preserving the existing requirement to select a non-`NEW` change type. On ordinary saves, preserve existing category state when the new list is omitted; do not introduce unrelated mandatory-input behavior.
- Before defining exact columns and constraints, inspect the current API, mapper/schema history, and database contract. Verify the common-code group and table structures through the read-only PostgreSQL MCP before implementation. The dated DB change must idempotently seed the two missing common-code items and add/backfill the revision-detail relation. Mirror the forward SQL, rollback, and change record in the required schema/migration locations and update `docs/database/db-schema.md`; follow the owner-approval procedure and do not apply it without approval.

## Version-Update Gate

- For an existing work standard, compare the submitted process-step and formula data with the persisted/current data.
- If either section has changed, reject an ordinary save and require the version-update operation. This rule applies to combined saves that also change auxiliary or set-product rows.
- Enforce the rule in both the frontend flow and the backend write path so direct API calls cannot bypass it.
- New work-standard creation and saves that do not change process steps or formula retain their existing behavior. Auxiliary-material and set-product changes retain the current version policy.
- Preserve existing validation, authorization, error response, and transaction behavior around version updates.

## Failure Handling

- Picker filters or selection errors remain visible in the picker/work-standard screen using its existing error pattern.
- An ordinary save rejected because process/formula changes require version update must show a clear validation message and preserve the user's edits.
- Version-update failures must not clear dirty state or discard the selected change categories.

## Verification

1. Formula addition passes multiple mode and raw-material account filter; applying several checked items appends each once.
2. Formula, auxiliary, and set-product cell replacement use single mode and change only the targeted row.
3. Auxiliary and set-product add pickers use their respective account filters; set-product tree context remains grouped and non-product rows cannot be selected.
4. Change categories allow multiple checked values and are restored from the saved response for each supported save path.
5. Process-step-only, formula-only, and combined process/formula modifications are rejected by ordinary save and accepted by version update; unchanged sections and unrelated auxiliary/set-product changes preserve existing behavior.
6. Backend tests verify the version gate and change-category persistence contract. Frontend tests cover picker mode/filter wiring and dirty-state preservation.
7. Run the relevant frontend tests/build, backend tests, and required responsive browser checks at 375px, 768px, and 1280px. Record any database or browser verification limits in the dated result document.

## Scope and Constraints

- No unrelated refactoring of the shared picker, work-standard tabs, or versioning flow.
- No database schema assumptions before read-only MCP/schema-history verification.
- Preserve unrelated existing worktree changes.
- Do not commit unless explicitly requested.
