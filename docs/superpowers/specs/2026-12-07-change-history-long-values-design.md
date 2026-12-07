# Change History Long Value Display Design

## Goal

Keep work-standard change-history values readable when snapshots contain very long text or large Base64 image strings.

## Approved Behavior

- Render ordinary text values with a maximum of two lines in the before/after table cells.
- Use CSS ellipsis after the second line.
- Wrap long text with MUI `Tooltip` so hover reveals the complete value.
- Detect `data:image/...;base64,...` values and render an actual image preview.
- Limit image previews to 160px wide and 120px high.
- Do not change history API contracts or snapshot storage.

## Components

The implementation stays in `frontend/src/shared/components/change-history/ChangeDiffView.tsx`. A small local value-rendering helper may be extracted into the same module or an adjacent change-history module when needed.

## Testing

Add a focused Vitest/Testing Library case proving:

- Long text is rendered inside a two-line ellipsis wrapper and exposes its full value through MUI Tooltip.
- A Base64/Data URL image is rendered as an `<img>` instead of raw text.
- Existing ordinary values and hidden ID behavior remain unchanged.
