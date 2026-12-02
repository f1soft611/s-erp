import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useReloadKey } from '../src/shared/comments/useReloadKey';

describe('useReloadKey', () => {
  it('keepsZeroOnInitialLoadAndScopeChange_incrementsOnSameScopeReplacement', () => {
    const { result, rerender } = renderHook(
      ({ value, id }: { value: object | null; id: number | null }) => useReloadKey(value, id),
      { initialProps: { value: null as object | null, id: null as number | null } },
    );
    expect(result.current).toBe(0);
    rerender({ value: { a: 1 }, id: 1 });
    expect(result.current).toBe(0);
    const same = { a: 2 };
    rerender({ value: same, id: 1 });
    expect(result.current).toBe(1);
    rerender({ value: same, id: 1 });
    expect(result.current).toBe(1);
    rerender({ value: { a: 3 }, id: 2 });
    expect(result.current).toBe(0);
    rerender({ value: { a: 4 }, id: 2 });
    expect(result.current).toBe(1);
  });
});
