import { describe, expect, it } from 'vitest';
import {
  allocateFefo,
  floorStockQty,
  isRoundingShortfall,
  stockLotKey,
} from '../src/shared/components/stock-pick/stockAllocate';
import type { StockLotOption } from '../src/shared/components/stock-pick';

const lot = (lotId: number, availableQty: string, locationCode = ''): StockLotOption => ({
  lotId, lotNo: `L${lotId}`, locationCode, availableQty, expireDt: null, manufactureDt: null, receiptDt: null,
});
const qtys = (result: ReturnType<typeof allocateFefo>) => result.allocations.map((item) => [item.lotId, item.qty]);

describe('floorStockQty', () => {
  it('rounds down exactly to the given places', () => {
    expect(floorStockQty('10.125', 2)).toBe('10.12');
    expect(floorStockQty('0.999', 0)).toBe('0');
    expect(floorStockQty('7', 0)).toBe('7');
    expect(floorStockQty('1.500000', 3)).toBe('1.5');
    expect(floorStockQty('12345678901234567.123456', 3)).toBe('12345678901234567.123');
  });

  it('keeps the value when places is undefined and treats unparsable input as 0', () => {
    expect(floorStockQty('1.234567', undefined)).toBe('1.234567');
    expect(floorStockQty('abc', 2)).toBe('0');
    expect(floorStockQty('-1', 2)).toBe('0');
  });
});

describe('allocateFefo', () => {
  it('rounds each LOT down to the places and carries the remainder to the next LOT (10.125 at 2 places)', () => {
    const result = allocateFefo([lot(1, '10.125'), lot(2, '5.000')], '12.5', { places: 2 });
    expect(qtys(result)).toEqual([[1, '10.12'], [2, '2.38']]);
    expect(result.shortageQty).toBe('0');
  });

  it('uses whole units at places 0 and reports what cannot be assigned', () => {
    const lots = [lot(1, '1.5'), lot(2, '2.7')];
    expect(qtys(allocateFefo(lots, '3', { places: 0 }))).toEqual([[1, '1'], [2, '2']]);
    const four = allocateFefo(lots, '4', { places: 0 });
    expect(qtys(four)).toEqual([[1, '1'], [2, '2']]);
    expect(four.shortageQty).toBe('1');
  });

  it('skips LOTs that hold less than one unit at the places', () => {
    const result = allocateFefo([lot(1, '0.4'), lot(2, '0.4'), lot(3, '0.4')], '1', { places: 0 });
    expect(result.allocations).toEqual([]);
    expect(result.shortageQty).toBe('1');
  });

  it('keeps the exact behavior without places (stock places not shorter than sales places)', () => {
    const result = allocateFefo([lot(1, '1.5'), lot(2, '2.7')], '3');
    expect(qtys(result)).toEqual([[1, '1.5'], [2, '1.5']]);
    expect(allocateFefo([lot(1, '1.5'), lot(2, '2.7')], '3', { places: 6 }).allocations)
      .toEqual(result.allocations);
  });

  it('subtracts reservations of other rows per LOT and never goes below zero', () => {
    const lots = [lot(11, '70', 'A'), lot(12, '240', 'B')];
    const result = allocateFefo(lots, '100', { reserved: { [stockLotKey(lots[0])]: '70', [stockLotKey(lots[1])]: '200' } });
    expect(qtys(result)).toEqual([[12, '40']]);
    expect(result.shortageQty).toBe('60');
    const over = allocateFefo(lots, '10', { reserved: { [stockLotKey(lots[0])]: '999' } });
    expect(qtys(over)).toEqual([[12, '10']]);
  });

  it('returns nothing for a non-positive or invalid quantity and ignores unparsable LOT quantities', () => {
    expect(allocateFefo([lot(1, '5')], '0')).toEqual({ allocations: [], shortageQty: '0' });
    expect(allocateFefo([lot(1, '5')], 'abc')).toEqual({ allocations: [], shortageQty: '0' });
    expect(qtys(allocateFefo([lot(1, 'x'), lot(2, '5')], '2'))).toEqual([[2, '2']]);
  });

  it('keeps the location code of each LOT row', () => {
    expect(allocateFefo([lot(1, '5', 'A-01')], '2').allocations).toEqual([{ locationCode: 'A-01', lotId: 1, qty: '2' }]);
  });
});

describe('isRoundingShortfall', () => {
  it('is true only when the raw availability covers the quantity but rounding leaves a shortage', () => {
    const lots = [lot(1, '1.5'), lot(2, '2.7')];
    expect(isRoundingShortfall(lots, '4', '1')).toBe(true);
    expect(isRoundingShortfall(lots, '5', '1')).toBe(false);
    expect(isRoundingShortfall(lots, '4', '0')).toBe(false);
    expect(isRoundingShortfall(lots, '4', '1', { [stockLotKey(lots[1])]: '1' })).toBe(false);
  });
});
