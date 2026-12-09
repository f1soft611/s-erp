# Stock Management UI Refresh Design

## Scope

This change covers four existing stock-management UI areas:

1. Redesign the base-stock status detail to follow the sales-order status detail pattern, including its document-share action and matching overflow menu.
2. Replace the stock-ledger history table with a read-only F1-Grid and color-code positive, negative, and zero quantity changes.
3. Replace the stock-closing history table with a read-only F1-Grid, show the processor's user name, and center every column except the remark column.
4. Redesign the stock-status bottom aggregates without changing which data is counted or how it is calculated.

The existing stock workflows remain read-only where they are read-only today. Existing stock quantities, ledger navigation, warnings, closing actions, permissions, comments, and change-history behavior must be preserved.

## Existing patterns and constraints

- The base-stock status detail is an overlay with a document header, status, a small overflow menu, detail rows, comments, and a change-history dialog. The sales-order status detail has a responsive author/status toolbar, document sharing, and a consistent `자세히보기` / `문서 공유하기` / `수정` / `이력보기` menu.
- Stock status already uses F1-Grid for the current-stock list. Its ledger help dialog currently renders an HTML table and must remain read-only; signed quantities are positive for increases and negative for decreases.
- Stock closing history currently renders an HTML table. Its API exposes `createdBy` as a login identifier. The existing database has `tb_stock_closing.created_by` and `tb_user.user_nm`; the response can add a display-name field through the existing read query without a schema migration.
- Use the existing short-link/share flow for base-stock documents. Before wiring the action, verify the accepted content type and resource-access mapping; extend that existing registry only if stock opening is not already supported. Do not introduce a second sharing mechanism or a database schema change.
- Preserve existing screen data and business rules. This work does not change stock calculations, posting, closing behavior, or permissions.

## Approaches considered

1. **Adapt each screen locally to existing patterns (recommended).** Reuse the established sales-order visual structure and existing F1-Grid component, while keeping stock-specific data and actions local. This limits risk and avoids coupling stock pages to sales-specific components.
2. **Create shared generic detail and grid-summary abstractions.** This could reduce duplication but adds a new abstraction for only these screens and risks changing unrelated pages.
3. **Make only cosmetic changes to the current tables.** This is the smallest change but does not meet the explicit F1-Grid requirements or the requested sales-order detail pattern.

## Proposed design

### Base-stock status detail

Use the sales-order detail hierarchy: responsive author/avatar and status row, document summary, grouped information, and a simple read-only MUI table for detail lines. Keep the existing fields, comments, and change-history dialog. Replace the current menu with the sales-order menu ordering and labels: `자세히보기`, `문서 공유하기`, separator, permission-gated `수정`, and `이력보기`. The share action copies the existing short link and uses the existing notification behavior.

Reuse `OwnerCommentsSection` for previous-comment pagination rather than adding stock-specific controls. Keep the existing preview renderer and reload key, and match the sales-order detail loading handshake: the parent detail panel remains loading until the selected owner's initial comment request settles. The shared component continues to decide whether to show `이전 댓글 보기` from the API's `hasPrevious` and cursor response.

### Stock-ledger help dialog

Keep the current dialog summary, mismatch/truncation warnings, history ordering, source-document links, and empty/loading/error states. Render ledger entries in F1-Grid with editing, row insertion/deletion, clipboard mutation, and checkbox selection disabled. Render `signedQty` in green for positive values, red for negative values, and the normal secondary color for zero.

### Stock-closing history

Render the same seven history fields in F1-Grid. Center all columns except `비고`, which remains left-aligned. Extend the response model with a user display name resolved from the existing user table while retaining the login identifier for compatibility and fallback when no user name is available. The grid remains non-editable and does not change closing controls.

### Stock-status aggregates

Keep the currently defined aggregate values and their scope exactly as-is. Re-present them in a responsive, visually grouped summary area at the bottom of the stock-status content, with clear labels, aligned number formatting, and theme-aware surfaces. The aggregate display must continue to reflect the same current view and filtered rows as before.

## Validation

- Focused frontend tests cover opening detail menu/share behavior, the initial comment-settled loading handshake and shared previous-comment paging, signed ledger color and read-only grid behavior, closing columns/alignment and processor name, and unchanged stock-status totals with the new presentation.
- Run the relevant frontend tests and build.
- Add a focused backend mapper/service test for closing processor display-name resolution if the response contract is extended.
- Capture a browser screenshot of the affected stock screens and record the outcome in the dated result document.
- No migration or database writes are expected. The read-only database check confirmed the existing closing and user display-name columns.
