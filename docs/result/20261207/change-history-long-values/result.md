# Change History Long Values Result

## Documents

- Work order: [20261207_004_변경이력긴값표시_작업지시서.md](../../../directions/20261207/20261207_004_변경이력긴값표시_작업지시서.md)
- Plan: [20261207_004_변경이력긴값표시_계획서.md](../../../plan/20261207/20261207_004_변경이력긴값표시_계획서.md)
- Spec: [20261207_004_변경이력긴값표시_상세사양서.md](../../../spec/20261207/20261207_004_변경이력긴값표시_상세사양서.md)

## Changed Files

- `frontend/src/shared/components/change-history/ChangeDiffView.tsx`
- `frontend/tests/change-history-panel.test.tsx`

## Behavior Summary

- Change-history before/after text values are limited to two lines with ellipsis when they exceed the cell area.
- Hovering a text value shows the complete value in an MUI tooltip.
- Supported Data URL/Base64 image values are rendered as bounded previews instead of raw strings.
- Image previews are limited to 160 px wide and 120 px high.

## Verification

- 35 focused frontend tests passed.
- `frontend/npm run build` passed.
- Browser verification passed with Playwright Chromium at 375 px, 768 px, and 1280 px.
- The 375 px view keeps the change table in its internal horizontal scroll area without document-level horizontal overflow.
- MUI tooltip display and bounded image preview were verified at all three widths.
- Screenshots:
  - [375 px](screenshots/change-history-long-values-375px.png)
  - [768 px](screenshots/change-history-long-values-768px.png)
  - [1280 px](screenshots/change-history-long-values-1280px.png)

## Commit Format

**Title:** Improve change history long-value display

**Content:**

- Add two-line ellipsis and full-value tooltips for change diff text
- Render supported Base64 and data-image values as bounded previews
- Add focused ChangeDiffView regression tests
