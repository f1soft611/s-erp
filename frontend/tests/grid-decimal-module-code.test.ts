import { describe, expect, it } from 'vitest';
import { resolveGridDecimalModuleCode } from '../src/shared/components/f1-grid/core/gridDecimalModuleCode';

describe('resolveGridDecimalModuleCode', () => {
  it('maps the module ids whose policy module code differs', () => {
    expect(resolveGridDecimalModuleCode('co')).toBe('COMMON');
    expect(resolveGridDecimalModuleCode('pr')).toBe('PRODUCTION');
  });

  it('uppercases module ids that already match the policy module code', () => {
    ['groupware', 'sales', 'materials', 'quality', 'hr', 'settings', 'stock'].forEach((id) => {
      expect(resolveGridDecimalModuleCode(id)).toBe(id.toUpperCase());
    });
  });

  it('keeps policy module codes as they are, ignoring case and spaces', () => {
    expect(resolveGridDecimalModuleCode('COMMON')).toBe('COMMON');
    expect(resolveGridDecimalModuleCode(' common ')).toBe('COMMON');
    expect(resolveGridDecimalModuleCode('Production')).toBe('PRODUCTION');
  });

  it('returns null for an empty module', () => {
    expect(resolveGridDecimalModuleCode('')).toBeNull();
    expect(resolveGridDecimalModuleCode('   ')).toBeNull();
    expect(resolveGridDecimalModuleCode(undefined)).toBeNull();
    expect(resolveGridDecimalModuleCode(null)).toBeNull();
  });
});
