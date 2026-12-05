# S-ERP Manual Video Production Design

- Date: 2026-12-04
- Pilot: 작업표준서 등록
- Source: User-provided “S-ERP 웹 메뉴얼 동영상 자동 제작 작업 지시서”
- Video tool: [OpenScreen](https://github.com/getopenscreen/openscreen) v2.4.0, selected by the user
- Result location: `docs/result/20261204/work-standard-registration/`

## Goal and scope

Create one verified Korean MP4 tutorial for the Work Standard registration menu, plus a step-by-step guide and reusable local production template. The pilot covers navigation to the registration screen, the currently verified input flow, save, and the resulting confirmation. It does not include a combined all-menu video; that can follow after the pilot template is accepted.

The video must show the real S-ERP interface and include restrained, readable captions, step numbers, click highlights, and only the zooms/callouts needed to make important controls clear. Narration is optional and is excluded from the pilot unless a free, local option is verified.

## Production options

1. **Playwright MCP + OpenScreen 2 MCP + FFmpeg (chosen):** Playwright MCP navigates and operates the real S-ERP UI. OpenScreen's local MCP records that visible session, adds cursor/click emphasis, zooms, captions, and annotations, and exports the tutorial. FFmpeg is used for local file verification or format conversion only when needed.
2. **Remotion + FFmpeg template:** can provide a custom React-based overlay pipeline, but it duplicates OpenScreen's built-in editing and may require a company license. Do not add Remotion unless no-cost eligibility is verified and OpenScreen cannot meet an identified visual requirement.
3. **Other video MCP (`@studiomeyer/mcp-video`):** it advertises recording, zoom/keyframes, captions, and animated text, but is third-party and not selected. Do not install it for this pilot.

## Architecture

- Configure official Playwright MCP as a trusted, repository-scoped server in `.mcp.json`; do not add it to user-wide MCP settings. It runs headed with a per-workspace persistent profile so the user can sign in locally without sharing credentials in chat.
- Connect OpenScreen 2's own MCP using its local stdio server. The app is not installed yet. Its built-in MCP provides recording, editing, caption, frame-review, and export tools; use on-device captioning and keep external AI providers/API keys disabled. Enable MCP edits only for the pilot project and turn them off after export.
- Keep automation and scenario material in `tools/erp-manual-video/`, separate from existing frontend/backend code. Store verified steps and timing/annotation data in a scenario manifest so later menus can reuse the workflow.
- Use OpenScreen's local editing tools for cursor/click emphasis, zoom, captions, arrows/text annotations, and MP4 export. The scenario manifest and a saved OpenScreen style preset are the reusable template for later menus.
- Use FFmpeg locally for metadata checks and any required re-encoding. Do not enable Playwright MCP arbitrary-code execution. Remotion is outside the pilot unless its free-use eligibility is established and a specific effect requires it.

## Pilot workflow

1. Install the user-selected official OpenScreen app and verify its local MCP server, recorder, and export functions. Configure both OpenScreen and Playwright MCP only after confirming the installation paths and server status.
2. Verify that Playwright MCP opens the local ERP page. The browser must be visible and the active session must be the user-confirmed isolated test environment.
3. The user signs in locally if needed. Begin recording only after authentication; use synthetic values and avoid real personal, vendor, or transaction data.
4. Inspect the live menu tree and registration UI, then confirm each field, validation, and save result from the actual application before including it in captions.
5. Execute one synthetic registration and capture the resulting success state. Do not delete or alter unrelated records. Stop before any write if the isolated DB connection or test-only data cannot be confirmed.
6. Add a concise title, numbered Korean captions, consistent lower-third, cursor/click highlights, and limited smooth zoom/callouts. Keep overlays clear of important application controls.
7. Export one MP4 and a Korean step guide. Later menus can reuse the same scenario and style contracts.

## Reusable project layout

```text
tools/erp-manual-video/
  scenarios/
    work-standard-registration.json
  scripts/
    openscreen-mcp.mjs
  README.md
```

The scenario contains the menu steps, Korean caption text, and verified annotation/timing notes. Do not edit OpenScreen's version-sensitive project JSON directly when an MCP tool can perform the operation. The saved OpenScreen style preset defines consistent caption and highlight styling. The result folder contains `01_작업표준서_등록_사용법.mp4`, verified Korean steps, a sanitized review contact sheet, and a concise result report. Keep result directory names in lowercase English.

## Safety and privacy

- The user confirmed the localhost ERP is connected to an isolated test database and permits saving a test standard. Treat that as the authorization boundary; do not write to production or use real master/person data.
- Credentials are entered only in the local browser and never included in scenario files, logs, captions, or recordings.
- Record only after login and inspect the frame sequence for names, credentials, account identifiers, and browser notifications before delivery.
- OpenScreen supports local MCP edits and an optional AI provider. Use only its local MCP; leave AI provider settings and API keys unused.
- No paid APIs, subscriptions, or metered cloud services. If OpenScreen cannot meet a required effect, verify Remotion free-use eligibility before adding dependencies; otherwise retain the local OpenScreen/FFmpeg workflow.

## Validation and completion

- Verify each described action against the actual UI and successful save result.
- Review OpenScreen frames/contact sheet and play the final export. Confirm it is MP4 and inspect duration, dimensions, and audio/video streams with `ffprobe`.
- Play the final video and inspect representative frames for readable Korean text, correctly aligned highlights, smooth zoom transitions, and absence of sensitive content or blank frames.
- Deliver `docs/result/20261204/work-standard-registration/01_작업표준서_등록_사용법.mp4`, a Korean step document, a sanitized review contact sheet/result report, and the reusable production `README`.
- Record unimplemented items and the exact tools/commands needed to rerun the process. Do not claim a capability that was not installed or verified.
