import { describe, expect, it } from 'vitest';
import {
  calculateFormulaPercentages,
  createFormulaColumns,
  createFormulaRow,
} from '../src/pages/co/work-standard/data/workStandardFormula';

const rule = { places: 2, rounding: 'HALF_UP' as const, trailingZeros: 'AUTO' as const };

describe('work standard formula weight', () => {
  it('calculates percentages from the total weight', () => {
    expect(calculateFormulaPercentages([30, 70], rule)).toEqual([30, 70]);
    expect(calculateFormulaPercentages([80, 70], rule)).toEqual([53.33, 46.67]);
  });

  it('balances rounded values to exactly 100', () => {
    expect(calculateFormulaPercentages([1, 1, 1], rule)).toEqual([33.34, 33.33, 33.33]);
    expect(calculateFormulaPercentages([50, 20.555, 20.34, 15, 15], { ...rule, places: 3 }))
      .toEqual([41.358, 17.002, 16.825, 12.408, 12.407]);
  });

  it('cannot calculate before all weights are supplied or if the total is zero', () => {
    expect(calculateFormulaPercentages([1, null], rule)).toBeNull();
    expect(calculateFormulaPercentages([0, 0], rule)).toBeNull();
  });

  it('places required editable weight before read-only content', () => {
    const columns = createFormulaColumns({
      disabled: false,
      bomTypeOptions: [],
      onOpenMaterialPicker: () => undefined,
    });
    const weight = columns.findIndex((column) => column.field === 'contentWeight');
    const content = columns.findIndex((column) => column.field === 'contentPercent');
    expect(weight).toBe(content - 1);
    expect(columns[weight].required).toBe(true);
    expect(columns[weight].editable).toBeTypeOf('function');
    expect(columns[content].editable).toBe(false);
    expect(createFormulaRow()).toHaveProperty('contentWeight', null);
  });
});
