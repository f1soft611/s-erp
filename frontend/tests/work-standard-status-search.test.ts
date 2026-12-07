import { describe, expect, it } from 'vitest';
import {
  toWorkStandardFilters,
  WORK_STANDARD_STATUS_SEARCH_FIELDS,
} from '../src/pages/co/work-standard/status/data/workStandardStatusSearch';

describe('work standard status search', () => {
  it('has no 조회 범위 field because only the latest revision of each item is listed', () => {
    const fields = WORK_STANDARD_STATUS_SEARCH_FIELDS.map((field) => field.field);
    expect(fields).not.toContain('scope');
    expect(fields).toEqual(['applyPeriod', 'itemKind', 'changeType']);
  });

  it('always asks for the latest revision only, even if an old scope value is present', () => {
    expect(toWorkStandardFilters('', {}).latestOnly).toBe(true);
    expect(toWorkStandardFilters('', { scope: 'all' } as never).latestOnly).toBe(true);
  });
});
