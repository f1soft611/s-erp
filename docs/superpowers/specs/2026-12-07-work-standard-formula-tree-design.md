# Work Standard Formula Tree Design (Part 3)

- Date: 2026-12-07
- Parent design: [Work Standard Revision Request Design](2026-12-04-work-standard-revision-design.md) (Part 3). Where this document differs, this document wins.
- Size: a small, single-screen change with one new read API and one new common-code group.

## Intent

Parts 1 and 2 made the work standard ID-based. Part 3 lets the formula tab show what a semi-finished (반제품) ingredient is made of, and requires a complete 100% formula, so later production-result consumption can rely on both.

## Decisions (user)

1. The formula tab becomes a tree grid. 소모공정 and 유효기간 FROM/TO columns are removed.
2. BOM 구분 is a common code group with two values, 구매품 (`PURCHASE`, default) and 반제품 (`SEMI`).
3. A top-level 반제품 row shows the **latest revision's** formula rows of that material's work standard as read-only children. Children that are themselves 반제품 are **not** expanded further (one level only). This replaces the parent design's "nested rows expand the same way".
4. **Save stores only the top-level rows.** The read-only children are never sent, stored or copied.
5. A formula can be saved only when its top-level 함량 total is exactly 100%. This replaces "not above 100%" on both client and server.
6. Existing rows are test data. No data migration; no conversion of old `bom_type` values.

## Calls made by me (please correct)

- The 100% rule counts top-level rows only (children excluded). 품규 (`itemKind = 'child'`) owns no formula and is exempt. An empty formula on a single/group item is not saved either (total 0 is not 100).
- The comparison is exact on the stored precision (`BigDecimal.compareTo` on the server, the same decimal contract on the client). No tolerance.
- Circular references are rejected at save time over the **full** depth, although display is one level. Reason: a cycle is a data error at any depth (the user confirmed 원료풀기 consumption will unpack one level only, so recursion is not the reason). Example: A has 반제품 B whose latest formula contains 반제품 A.
- `F1Tree` has no expand event and computes `hasChildren` from `rows`, so children cannot be fetched at the moment of expanding without changing the common component. Instead the tab fetches the children when a row becomes 반제품 with a material (on load, material change, BOM 구분 change), injects them as read-only child rows, and keeps them **collapsed** by default. To the user it behaves like expand-on-demand. The common F1Tree is not changed.
- 원료풀기 stays on top-level rows only, editable only for a 반제품 row whose material has a work standard. When BOM 구분 goes back to 구매품 or the material has no work standard, 원료풀기 is cleared.
- Only the formula's own columns are dropped from the UI and the save INSERT/upsert; the DB columns `consume_process`, `valid_from`, `valid_to` stay with their defaults (same approach as Part 2). Dropping them is out of scope.

## Approaches

- Children by read API fetched per row (chosen): always latest, same path for rows edited in the screen, nothing stored.
- Children embedded in the detail response (rejected): edited rows still need the API, larger responses.
- Add lazy-load support to F1Tree (rejected): changes a shared component for one screen.

## Behavior

- Columns: 투입순서, 원료코드, 원료명, 규격, 단위, 함량(%), BOM구분, 원료풀기. Tree column is 원료명.
- Child rows show the child material, 규격, 단위, 함량(%) of the source formula. They are not selectable for delete/duplicate/edit and carry a "읽기 전용" look. 투입순서 of a child is the source formula's label.
- A 반제품 row whose material has no work standard shows no children and 원료풀기 stays disabled.
- Dirty state: injecting or removing children never makes the page dirty and never appears in the grid change set. Children are rebuilt from the latest rows, not from the saved response.
- Save validation (client message and server `IllegalArgumentException`): `배합비 함량 합계는 100%여야 합니다.` plus the current total; circular reference: `순환 참조되는 반제품은 배합비에 추가할 수 없습니다.`

## API

- New read-only endpoint, name and path following existing work-standard controllers: input = tenant (from session) + `materialId`; output = the latest revision's formula rows (`formulaDetailId`, `inputOrder`, `materialId/Code/Name`, `spec`, `unit`, `contentPercent`, `bomType`), or an empty list when none exists. Sorted by `sort_seq`.
- Save contract unchanged except `bomType` accepts only `PURCHASE`/`SEMI` (validated against the common code group).

## Data

- Seed common code group `BOM_TYPE` (name to be confirmed against the existing group naming) with `PURCHASE`, `SEMI` per tenant, SQL + rollback in `docs/database` and `backend/DATABASE`, `db-schema.md` updated. DB MCP check before implementation (table list confirmed `tb_common_code_group`/`tb_common_code_item` exist).

## Out of scope

Part 4, production-result consumption, dropping columns, changing F1Tree, converting old data.

## Left to the builder

Endpoint path, exact code-group id, tree adapter details (`parentKey`, row ids for children), tests per layer.
