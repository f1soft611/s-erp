import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useArchiveFolderHistory } from '../src/pages/groupware/community/archive/hooks/useArchiveFolderHistory';

describe('useArchiveFolderHistory', () => {
  it('starts without back/forward targets', () => {
    const { result } = renderHook(() => useArchiveFolderHistory(''));
    expect(result.current.canGoBack).toBe(false);
    expect(result.current.canGoForward).toBe(false);
  });

  it('walks back and forward through pushed folders', () => {
    const { result } = renderHook(() => useArchiveFolderHistory(''));
    act(() => result.current.push('A'));
    act(() => result.current.push('B'));
    expect(result.current.canGoBack).toBe(true);

    let target: string | null = null;
    act(() => {
      target = result.current.back();
    });
    expect(target).toBe('A');
    expect(result.current.canGoForward).toBe(true);

    act(() => {
      target = result.current.forward();
    });
    expect(target).toBe('B');
    expect(result.current.canGoForward).toBe(false);
  });

  it('drops forward history on a new push and ignores a repeated folder', () => {
    const { result } = renderHook(() => useArchiveFolderHistory(''));
    act(() => result.current.push('A'));
    act(() => result.current.push('A'));
    act(() => result.current.push('B'));
    act(() => {
      result.current.back();
    });
    act(() => result.current.push('C'));
    expect(result.current.canGoForward).toBe(false);

    let target: string | null = null;
    act(() => {
      target = result.current.back();
    });
    expect(target).toBe('A');
    act(() => {
      target = result.current.back();
    });
    expect(target).toBe('');
    expect(result.current.canGoBack).toBe(false);
  });

  it('returns null when there is nowhere to go', () => {
    const { result } = renderHook(() => useArchiveFolderHistory('X'));
    expect(result.current.back()).toBeNull();
    expect(result.current.forward()).toBeNull();
  });
});
