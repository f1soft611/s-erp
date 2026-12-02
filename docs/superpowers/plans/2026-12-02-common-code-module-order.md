# Common Code Group Module Ordering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Order common-code group tree siblings with common first and then the system module-management order, without changing group hierarchy or same-module ordering.

**Architecture:** Reuse the ordered module options already loaded by `CommonCodeManagementPage`. Add a pure group-row ordering function in the common-code grid data module and pass it to the existing `F1Tree.getRowOrder` hook; stable ties preserve current API order.

**Tech Stack:** React, TypeScript, F1Tree, Vitest, Vite.

---

## File map

- Modify `frontend/src/pages/co/master/common-code/data/commonCodeManagementGrid.ts`: define a pure function that maps group module codes to ordering ranks.
- Modify `frontend/src/pages/co/master/common-code/components/CommonCodeManagementPanel.tsx`: memoize and pass the rank callback to F1Tree.
- Modify `frontend/tests/common-code-management-page.test.tsx`: exercise the real common-code panel tree and cover module ordering, hierarchy, and stable input order.
- Create `docs/directions/20261202/20261202_001_공통코드_그룹_모듈순_작업지시서.md`, `docs/plan/20261202/20261202_001_공통코드_그룹_모듈순_계획서.md`, and `docs/spec/20261202/20261202_001_공통코드_그룹_모듈순_상세사양서.md`: preserve the request, plan, and accepted behavior.

### Task 1: Add focused ordering regression coverage

**Files:**
- Modify: `frontend/tests/common-code-management-page.test.tsx`

- [x] **Step 1: Add a failing ordering test**

Add this fixture helper near the tests:

```tsx
const makeGroup = (
  id: string,
  moduleCd: string,
  parentGroupId: string | null = null,
) => ({
  id,
  groupCode: id,
  groupNm: id,
  moduleCd,
  parentGroupId,
  groupDc: '',
  sortOrder: 1,
  useAt: 'Y' as const,
});
```

Add a test named `orders common-code group siblings by module order`. Render `CommonCodeManagementPanel` with the real F1Tree, `groupsLoading={false}`, and these groups in input order:

```tsx
[
  makeGroup('purchase', 'PURCHASE'),
  makeGroup('sales-parent', 'SALES'),
  makeGroup('sales-child', 'SALES', 'sales-parent'),
  makeGroup('common', ''),
  makeGroup('sales-second', 'SALES'),
  makeGroup('inactive', 'INACTIVE'),
]
```

Pass `moduleOptions={[{ value: 'SALES', label: '영업' }, { value: 'PURCHASE', label: '구매' }]}`. Assert the rendered `[data-f1-grid-row-id]` sequence is `['common', 'sales-parent', 'sales-child', 'sales-second', 'purchase', 'inactive']`. This verifies response order, stable same-module siblings, inactive-module placement, and hierarchy through the actual panel.

Add a second test with no module options and groups in purchase, common, sales input order. Assert rendered IDs are `['common', 'purchase', 'sales']`, confirming the fallback only prioritizes common and does not invent an order among non-common groups.

Use this assertion pattern for each test:

```tsx
const tree = screen.getByRole('grid', { name: '공통코드 그룹 트리' });
const rowIds = Array.from(
  tree.querySelectorAll('[data-f1-grid-row-id]'),
  (row) => row.getAttribute('data-f1-grid-row-id'),
);
expect(rowIds).toEqual([
  'common',
  'sales-parent',
  'sales-child',
  'sales-second',
  'purchase',
  'inactive',
]);
```

In the fallback test, use the expected list `['common', 'purchase', 'sales']`.

- [x] **Step 2: Run the focused test and confirm it fails**

Run from `frontend`:

```powershell
node .\node_modules\vitest\vitest.mjs run tests\common-code-management-page.test.tsx -t "orders common-code group siblings by module order" --maxWorkers=1
```

Expected: FAIL because the panel still preserves its unranked input order.

### Task 2: Implement module-aware sibling ordering

**Files:**
- Modify: `frontend/src/pages/co/master/common-code/data/commonCodeManagementGrid.ts`
- Modify: `frontend/src/pages/co/master/common-code/components/CommonCodeManagementPanel.tsx`

- [x] **Step 1: Add the minimal ordering function**

In `commonCodeManagementGrid.ts`, export this function. Common gets rank `0`; active module options get their response index plus one; missing module options share the final rank so F1Tree preserves their original relative order:

```ts
export function buildGroupRowOrder(
  moduleOptions: CommonCodeModuleOption[],
): (row: CommonCodeGroupRow) => number {
  const moduleOrder = new Map<string, number>();
  moduleOptions.forEach((option, index) => {
    const moduleCd = normalizeModuleCd(option.value);
    if (moduleCd) moduleOrder.set(moduleCd, index + 1);
  });

  return (row) => {
    const moduleCd = normalizeModuleCd(row.moduleCd);
    if (!moduleCd) return 0;
    return moduleOrder.get(moduleCd) ?? moduleOptions.length + 1;
  };
}
```

Include `normalizeModuleCd` in the import from `commonCodeManagement.types.ts`.

- [x] **Step 2: Wire the function into the existing group tree**

Import `buildGroupRowOrder` in `CommonCodeManagementPanel.tsx`. Before the return, memoize it with `const groupRowOrder = useMemo(() => buildGroupRowOrder(moduleOptions), [moduleOptions]);`. Pass `getRowOrder={groupRowOrder}` to the existing group `F1Tree`. Do not change the supplied rows, group `sortOrder`, fetch calls, or save behavior.

- [x] **Step 3: Run the focused ordering test**

Run from `frontend`:

```powershell
node .\node_modules\vitest\vitest.mjs run tests\common-code-management-page.test.tsx -t "orders common-code group siblings by module order" --maxWorkers=1
```

Expected: PASS for common-first ordering, module response rank, stable ties, unlisted modules, hierarchy, and empty options.

- [x] **Step 4: Run the complete common-code management page test**

Run from `frontend`:

```powershell
node .\node_modules\vitest\vitest.mjs run tests\common-code-management-page.test.tsx --maxWorkers=1
```

Expected: all tests in the common-code management page file pass.

- [x] **Step 5: Build the frontend**

Run from `frontend`:

```powershell
npm run build
```

Expected: TypeScript and Vite build complete successfully.

## Scope check

No DB/API changes are needed: `EgovSystemModule_SQL_postgresql.xml` already orders modules by `sort_order` and `module_id`, and the common-code page already fetches those module options. The design only changes sibling presentation order in the existing F1Tree.
