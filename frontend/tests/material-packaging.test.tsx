import { describe, expect, it } from 'vitest';
import { createMaterialColumns, createMaterialRow } from '../src/pages/co/master/materials/data/materialGridData';
import {
  isPackagingEditable,
  packagingPatch,
  resolvePackagingRules,
  roundByRule,
  type PackagingRules,
} from '../src/pages/co/master/materials/data/materialPackaging';
import { buildChildMaterialDraft } from '../src/pages/co/master/materials/data/materialHierarchy';
import {
  normalizeMaterialRow,
  toMaterialPayload,
} from '../src/pages/co/master/materials/services/materialManagement.service';
import type { MaterialRow } from '../src/pages/co/master/materials/types/materialManagement.types';
import { getDecimalColumnContract } from '../src/shared/services/decimalColumnContract';

const policy = {
  number: { places: 0, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
  decimal: { places: 3, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
  currency: { places: 3, rounding: 'HALF_UP', trailingZeros: 'FIXED' },
} as const;
const rules = resolvePackagingRules(getDecimalColumnContract('co.material'), policy) as PackagingRules;
const base = createMaterialRow();
const row = (patch: Partial<MaterialRow>): MaterialRow => ({ ...base, ...patch });

describe('policy rules for the package values', () => {
  it('resolves the three values from the module decimal policy', () => {
    expect(rules.materialWeight).toEqual({ places: 3, rounding: 'HALF_UP' });
    expect(rules.pkgWeight).toEqual({ places: 3, rounding: 'HALF_UP' });
    expect(rules.pkgQty).toEqual({ places: 3, rounding: 'HALF_UP' });
    expect(resolvePackagingRules(getDecimalColumnContract('co.material'), undefined)).toBeUndefined();
    const tenPlaces = { ...policy, decimal: { places: 4, rounding: 'DOWN', trailingZeros: 'FIXED' } } as const;
    expect(resolvePackagingRules(getDecimalColumnContract('co.material'), tenPlaces)?.pkgQty).toEqual({ places: 4, rounding: 'DOWN' });
  });

  it('rounds by the policy places and mode without floating point drift', () => {
    expect(roundByRule(1.005, { places: 2, rounding: 'HALF_UP' })).toBe(1.01);
    expect(roundByRule(10 / 3, { places: 3, rounding: 'HALF_UP' })).toBe(3.333);
    expect(roundByRule(10 / 3, { places: 3, rounding: 'UP' })).toBe(3.334);
    expect(roundByRule(20 / 3, { places: 3, rounding: 'DOWN' })).toBe(6.666);
    expect(roundByRule(2, { places: 4, rounding: 'HALF_UP' })).toBe(2);
    expect(roundByRule(0, { places: 3, rounding: 'HALF_UP' })).toBe(0);
  });
});

describe('package weight and quantity calculation', () => {
  it('calculates the quantity from the weight and the weight from the quantity (unit weight 5)', () => {
    const unit = row({ materialWeight: 5 });
    // PKG중량 10 → PKG수량 2
    expect(packagingPatch(unit, 'pkgWeight', 10, rules)).toEqual({ pkgWeight: 10, pkgQty: 2, pkgBasis: 'WEIGHT' });
    // PKG수량 2 → PKG중량 10
    expect(packagingPatch(unit, 'pkgQty', 2, rules)).toEqual({ pkgQty: 2, pkgWeight: 10, pkgBasis: 'QTY' });
    expect(packagingPatch(unit, 'pkgWeight', '10', rules)).toMatchObject({ pkgQty: 2 });
  });

  it('rounds the derived value by the policy', () => {
    expect(packagingPatch(row({ materialWeight: 3 }), 'pkgWeight', 10, rules)).toMatchObject({ pkgQty: 3.333 });
    expect(packagingPatch(row({ materialWeight: 3 }), 'pkgQty', 3.333, rules)).toMatchObject({ pkgWeight: 9.999 });
  });

  it('clears both values when one is cleared', () => {
    const filled = row({ materialWeight: 5, pkgWeight: 10, pkgQty: 2 });
    expect(packagingPatch(filled, 'pkgWeight', '', rules)).toEqual({ pkgWeight: null, pkgQty: null, pkgBasis: 'WEIGHT' });
    expect(packagingPatch(filled, 'pkgQty', null, rules)).toEqual({ pkgQty: null, pkgWeight: null, pkgBasis: 'QTY' });
  });

  it('keeps the last typed side when the unit weight changes', () => {
    const byWeight = row({ materialWeight: 5, pkgWeight: 10, pkgQty: 2, pkgBasis: 'WEIGHT' });
    expect(packagingPatch(byWeight, 'materialWeight', 4, rules)).toEqual({ materialWeight: 4, pkgQty: 2.5 });
    const byQty = row({ materialWeight: 5, pkgWeight: 10, pkgQty: 2, pkgBasis: 'QTY' });
    expect(packagingPatch(byQty, 'materialWeight', 4, rules)).toEqual({ materialWeight: 4, pkgWeight: 8 });
  });

  it('starts from the quantity when nothing was typed yet', () => {
    const saved = row({ materialWeight: 5, pkgWeight: 10, pkgQty: 2 });
    expect(packagingPatch(saved, 'materialWeight', 4, rules)).toEqual({ materialWeight: 4, pkgWeight: 8 });
  });

  it('empties the package values when the unit weight is cleared or zero', () => {
    const filled = row({ materialWeight: 5, pkgWeight: 10, pkgQty: 2 });
    expect(packagingPatch(filled, 'materialWeight', '', rules)).toEqual({ materialWeight: null, pkgWeight: null, pkgQty: null });
    expect(packagingPatch(filled, 'materialWeight', 0, rules)).toEqual({ materialWeight: 0, pkgWeight: null, pkgQty: null });
  });

  it('only stores the typed value when the policy is not known yet or the unit weight is missing', () => {
    expect(packagingPatch(row({ materialWeight: 5 }), 'pkgWeight', 10, undefined)).toEqual({ pkgWeight: 10, pkgBasis: 'WEIGHT' });
    expect(packagingPatch(row({ materialWeight: null }), 'pkgQty', 2, rules)).toEqual({ pkgQty: 2, pkgBasis: 'QTY' });
    expect(packagingPatch(row({ materialWeight: 5 }), 'materialWeight', 6, undefined)).toEqual({ materialWeight: 6 });
  });

  it('keeps an unreadable value as typed so validation can report it', () => {
    expect(packagingPatch(row({ materialWeight: 5 }), 'pkgWeight', 'abc', rules)).toEqual({ pkgWeight: 'abc' });
  });

  it('allows package input only after a positive unit weight', () => {
    expect(isPackagingEditable(row({ materialWeight: 5 }))).toBe(true);
    expect(isPackagingEditable(row({ materialWeight: 0 }))).toBe(false);
    expect(isPackagingEditable(row({ materialWeight: null }))).toBe(false);
  });
});

describe('package columns', () => {
  const options = [{ groupCode: 'ITEM_UNIT', itemCode: 'KG', itemName: 'KG' }];

  it('labels the three values with the selected base unit and disables only the hidden PKG중량 input without a unit weight', () => {
    const columns = createMaterialColumns(true, options, [], undefined, false, undefined, rules);
    const column = (field: string) => columns.find((candidate) => candidate.field === field)!;
    const formLabel = (field: string, target: MaterialRow) => (column(field).form!.label as (r: MaterialRow) => string)(target);
    const kg = row({ unit: 'KG', materialWeight: 5 });

    expect(column('materialWeight').headerName).toBe('중량');
    expect(formLabel('materialWeight', kg)).toBe('중량');
    expect(formLabel('pkgWeight', kg)).toBe('PKG중량(KG/BOX)');
    expect(formLabel('pkgQty', kg)).toBe('박스당수량(EA/BOX)');
    expect(formLabel('materialWeight', row({ unit: '' }))).toBe('중량');
    const disabled = column('pkgWeight').form?.disabled as (r: MaterialRow) => boolean;
    expect(disabled(kg)).toBe(false);
    expect(disabled(row({ materialWeight: null }))).toBe(true);
    // 박스당수량은 중량 없이도 입력할 수 있다.
    expect(column('pkgQty').editable).toBe(true);
    expect(column('pkgWeight').min).toBe(0);
  });

  it('applies the calculation through the column value handlers', () => {
    const columns = createMaterialColumns(true, [], [], undefined, false, undefined, rules);
    const handler = (field: string) => columns.find((candidate) => candidate.field === field)!.onValueChange!;
    const unit = row({ materialWeight: 5 });
    expect(handler('pkgWeight')(unit, 10)).toMatchObject({ pkgQty: 2 });
    expect(handler('pkgQty')(unit, 2)).toMatchObject({ pkgWeight: 10 });
    expect(handler('materialWeight')(row({ materialWeight: 5, pkgQty: 2, pkgWeight: 10 }), 4)).toMatchObject({ pkgWeight: 8 });
  });

  it('does not calculate before the policy is known', () => {
    const columns = createMaterialColumns(true);
    const handler = columns.find((candidate) => candidate.field === 'pkgWeight')!.onValueChange!;
    expect(handler(row({ materialWeight: 5 }), 10)).toEqual({ pkgWeight: 10, pkgBasis: 'WEIGHT' });
  });
});

describe('package values in the response, payload and child draft', () => {
  const source = {
    materialId: 12, materialName: '생초콜릿', materialTypeCode: 'PRODUCT', expiryedStatus: 'NONE', matCataType: '',
    materialWeight: 5, pkgWeight: 10, pkgQty: 2, safeInvoice: 0, expiryedCount: null,
  };

  it('reads decimals and nulls from the server and sends them back without the UI-only basis', () => {
    const loaded = normalizeMaterialRow(source);
    expect(loaded).toMatchObject({ materialWeight: 5, pkgWeight: 10, pkgQty: 2 });
    expect(normalizeMaterialRow({ ...source, materialWeight: 5.5, pkgWeight: null, pkgQty: null })).toMatchObject({ materialWeight: 5.5, pkgWeight: null, pkgQty: null });
    const payload = toMaterialPayload({ ...loaded, pkgBasis: 'WEIGHT', materialCode: '000012' }, false) as Record<string, unknown>;
    expect(payload).toMatchObject({ materialWeight: 5, pkgWeight: 10, pkgQty: 2 });
    expect(payload).not.toHaveProperty('pkgBasis');
  });

  it('allows 박스당수량 alone without PKG중량 or 중량 (server validates the triple only when all three are present)', () => {
    const loaded = { ...normalizeMaterialRow(source), materialCode: '000012' };
    expect(toMaterialPayload({ ...loaded, pkgQty: null }, false)).toMatchObject({ pkgWeight: 10, pkgQty: null });
    expect(toMaterialPayload({ ...loaded, materialWeight: null }, false)).toMatchObject({ materialWeight: null, pkgWeight: 10, pkgQty: 2 });
    expect(toMaterialPayload({ ...loaded, materialWeight: null, pkgWeight: null }, false)).toMatchObject({ materialWeight: null, pkgWeight: null, pkgQty: 2 });
    expect(() => toMaterialPayload({ ...loaded, pkgWeight: -10 }, false)).toThrow('PKG중량은 0 이상');
    expect(toMaterialPayload({ ...loaded, pkgWeight: null, pkgQty: null }, false)).toMatchObject({ materialWeight: 5, pkgWeight: null, pkgQty: null });
  });

  it('copies the unit weight and package values into a child draft without the UI-only basis', () => {
    const draft = buildChildMaterialDraft({ ...normalizeMaterialRow(source), pkgBasis: 'WEIGHT' });
    expect(draft).toMatchObject({ materialWeight: 5, pkgWeight: 10, pkgQty: 2 });
    expect(draft).not.toHaveProperty('pkgBasis');
  });
});
