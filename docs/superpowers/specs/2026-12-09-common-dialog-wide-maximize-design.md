# CommonDialog Wide Size and Maximize Design

## Context

`CommonDialog` is the shared modal used by work screens. Its current sizes range
from `xs` (480px) through `xl` (1200px), with viewport-safe width sizing. Header
and detail workflows opened from a right-side detail panel can contain forms or
read-only detail content that need more horizontal room.

## Decision

Add an `xxl` size with a 1440px maximum width, preserving 24px viewport gutters
when the viewport is narrower. Apply it only to header/detail edit and detail
view dialogs launched through the right-side detail panel's More actions; do
not widen pickers, confirmation dialogs, or unrelated modal types.

The `xxl` dialog will have a maximize/restore control in its header. Maximized
state fills the viewport without gutters; restoring returns to the normal
`xxl` layout. Hide the control when the dialog is already full-screen on mobile.
Reset maximized state when the dialog closes so a later opening starts at the
normal width.

All existing sizes, the default `md`, existing call sites outside the stated
workflows, and existing mobile full-screen behavior remain unchanged.

## Alternatives

1. **Add `xxl` and apply it to the specified header/detail workflows (selected):**
   reuses the established size API while limiting the larger layout and new
   control to dialogs that need them.
2. **Add an arbitrary width prop:** offers per-dialog flexibility but risks
   inconsistent widths and adds more API than the request needs.
3. **Change `xl` or make every dialog maximizable:** affects existing users of
   `xl` and unrelated pickers or confirmation dialogs.

## Behavior and Acceptance Criteria

- `xxl` renders at `min(1440px, calc(100vw - 48px))`.
- Only `xxl` dialogs expose the maximize/restore control.
- Maximizing fills the viewport; restoring returns to normal `xxl` sizing.
- Maximized state resets when the dialog closes.
- When `fullScreenOnMobile` already makes the dialog full-screen, the maximize
  control is not shown.
- Existing sizes and default sizing remain unchanged.
- Only right-detail-panel header/detail edit and detail-view dialogs adopt
  `xxl`; selection and confirmation dialogs retain their current sizes.
- The control has accessible labels for both maximize and restore states.

## Verification

- Add focused `CommonDialog` tests for `xxl` responsive sizing, maximize and
  restore, close/reset behavior, mobile full-screen, accessible labels, and
  regression coverage for existing sizes.
- Run the focused dialog tests and frontend build.
- Verify rendering at 375px, 768px, and 1280px in a browser. Record actual
  screenshots and results in the dated result report.

## Scope

Frontend shared dialog behavior, the directly affected right-detail-panel
header/detail edit and detail-view dialog call sites, related tests, and dated
project documentation. No backend or database changes are included.
