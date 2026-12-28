import { describe, expect, it } from 'vitest';
import type { WorkdayItem } from '../src/pages/co/master/workday/types/workday.types';
import { applyChanges, dayColor, specialDays, summarizeMonth } from '../src/pages/co/master/workday/utils/workdayRules';

const item = (workdayDate: string, dayType: WorkdayItem['dayType'], source: WorkdayItem['source'] = 'PATTERN'): WorkdayItem =>
  ({ workdayDate, dayType, dayName: '', memo: '', source });

describe('workdayRules', () => {
  const items = [item('2027-01-01', 'PUBLIC_HOLIDAY', 'API'), item('2027-01-02', 'COMPANY_HOLIDAY'),
    item('2027-01-04', 'WORK'), item('2027-01-09', 'SPECIAL_WORK', 'MANUAL'), item('2027-02-01', 'COMPANY_HOLIDAY', 'MANUAL')];

  it('counts work days including special work and off days of the month', () => {
    expect(summarizeMonth(items, '2027-01')).toEqual({ workDays: 2, offDays: 2 });
  });

  it('lists holidays and special work but not the weekly pattern', () => {
    expect(specialDays(items, '2027-01').map((row) => row.workdayDate)).toEqual(['2027-01-01', '2027-01-09']);
  });

  it('overlays unsaved changes by date', () => {
    const changed = applyChanges(items, { '2027-01-04': item('2027-01-04', 'COMPANY_HOLIDAY', 'MANUAL') });
    expect(changed[2].dayType).toBe('COMPANY_HOLIDAY');
    expect(changed[0]).toBe(items[0]);
  });

  it('colors public holidays and sundays red and saturdays blue', () => {
    expect(dayColor('2027-01-01', 'PUBLIC_HOLIDAY')).toBe('red');
    expect(dayColor('2027-01-02', 'COMPANY_HOLIDAY')).toBe('blue');
    expect(dayColor('2027-01-03', 'WORK')).toBe('red');
    expect(dayColor('2027-01-04', 'WORK')).toBeNull();
    // 직접 지정한 휴무일은 평일·토요일이어도 빨강.
    expect(dayColor('2027-01-05', 'COMPANY_HOLIDAY', 'MANUAL')).toBe('red');
    expect(dayColor('2027-01-09', 'COMPANY_HOLIDAY', 'MANUAL')).toBe('red');
  });
});
