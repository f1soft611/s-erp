# Document feed body assertion stability

Date: 2026-12-02 / Status: user-approved design; specification review pending

## Context

PR #106's frontend CI failed in
`tests/document-write-page/document-write-page.part3.test.tsx`, in
`renders every filtered document as a complete feed card with comments and
reactions`. After the six cards were present, a `findByText` assertion could not
find a card's full body. The test renders `DashboardContent`; the detail feed
loads body HTML through `useDocumentApprovalBody` after React effects run.

The PR does not change this test or document-feed implementation. Its only
document-feed-related change raises a separate `part4` retry test's body-query
timeout. The same `part3` test passed on the base commit in an isolated run;
the base full CI run failed in a different workspace-feed test. Thus the
failure is intermittent and not currently evidence of a product regression.

## Goal and constraints

- Keep all six-card, body-content, comment, reaction, approval-line, and
  attachment assertions.
- Make the test tolerate delayed DOM rendering under CI load without hiding
  missing content.
- Do not change global or test-level Vitest timeouts, skip/retry the test, or
  alter production code unless investigation confirms a product defect.
- If body text still fails to render within the focused wait, trace and fix the
  underlying product behavior rather than extending the wait again.

## Approaches considered

1. **Increase only the full-body `findByText` query timeout** to 5 seconds,
   consistent with the separate `part4` retry test. This keeps the test
   checking the same DOM contract and is the smallest change.
2. Rewrite the test to wait for an intermediate detail/body-ready state.
   This adds an implementation-coupled signal without improving the user-visible
   assertion.
3. Change the production body-loading/rendering flow. This is appropriate only
   if a missing body can be reproduced beyond a reasonable wait; current base
   evidence does not establish that.

## Chosen design

Use approach 1 for the body text query in `part3`. Keep the existing per-card
loop and every assertion unchanged. Do not adjust global or test-level timeouts.
If the content remains absent after the focused wait, stop and investigate the
production path before making another change.

## Verification

- Run the affected test file under the repository's CI Vitest settings.
- Repeat the affected file to check for intermittent failures.
- Record the base/PR CI comparison and exact test results in the dated result
  document. No screenshot is applicable because this is a test-only adjustment.
