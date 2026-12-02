import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(`src/pages/${path}`, 'utf8');

const editorDialogs = [
  'materials/request/status/components/PurchaseRequestEditorDialog.tsx',
  'materials/order/status/components/PurchaseOrderEditorDialog.tsx',
  'materials/receipt/status/components/PurchaseReceiptEditorDialog.tsx',
  'materials/arrival/status/components/PurchaseArrivalEditorDialog.tsx',
  'materials/outbound/status/components/PurchaseOutboundEditorDialog.tsx',
  'quality/inspect/status/components/QualityInspectionEditorDialog.tsx',
];

const createPages = [
  'materials/request/create/PurchaseRequestCreatePage.tsx',
  'materials/outbound/request/PurchaseOutboundRequestCreatePage.tsx',
  'materials/order/create/PurchaseOrderCreatePage.tsx',
  'materials/receipt/create/PurchaseReceiptCreatePage.tsx',
  'materials/arrival/create/PurchaseArrivalCreatePage.tsx',
  'materials/outbound/create/PurchaseOutboundCreatePage.tsx',
  'quality/inspect/create/QualityInspectionCreatePage.tsx',
];

describe('purchase and quality dialog body padding follows the common rule', () => {
  it.each(editorDialogs)('%s opens CommonDialog with disableBodyGutters', (file) => {
    expect(read(file)).toMatch(/<CommonDialog[\s\S]*?\bdisableBodyGutters\b/);
  });

  it.each(createPages)('%s uses COMMON_DIALOG_BODY_PADDING when embedded and 16px otherwise', (file) => {
    const source = read(file);
    expect(source).toContain('...(embedded ? COMMON_DIALOG_BODY_PADDING : { px: 2, pt: 2, pb: 2 })');
    expect(source).not.toMatch(/embedded \? 0 : 2/);
  });
});
