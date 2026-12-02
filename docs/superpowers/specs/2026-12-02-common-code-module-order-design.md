# Common Code Group Module Ordering Design

## Context

The common-code group tree currently preserves the group API's parent and `sort_order` ordering. The existing `/api/v1/system/modules` response is already ordered by the system module `sort_order`; the page uses it for the group module selector.

## Approved behavior

- Show groups assigned to the common module first.
- Within each parent/sibling level, order module-assigned groups by the existing system module order.
- Keep each sibling group's current order when multiple groups have the same module.
- Preserve the parent-child hierarchy; do not flatten or regroup groups across parents.
- Groups whose module is absent from the active module options remain after ranked module groups and keep their current relative order.

## Design

Apply the module rank in the frontend group tree using the already-loaded module options' response order. Use the tree's sibling ordering hook so module ordering never changes parent-child relationships. Do not change the database, backend group API, module API contract, or the group ordering within a module.

The module options request is already best-effort. If it fails or returns no active modules, keep common groups first and preserve the current relative order of non-common groups rather than inventing a module order.

## Alternatives considered

1. **Frontend sibling ordering (selected):** uses the existing module response order and keeps the change local to this screen.
2. **Backend ordering via a module-table join:** changes the group query and DB-facing contract despite this being a screen-specific ordering request.
3. **Alphabetical module ordering:** ignores the explicit order maintained by system module management.

## Verification

- Add or update a focused frontend test proving common-first and module-rank ordering while retaining same-module sibling order and hierarchy.
- Run the common-code management page test and frontend build.
- Confirm no API or database behavior changes.
