import { render, renderHook, screen, act } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { KanbanViewSkeleton } from '../src/shared/components/view-mode/KanbanViewSkeleton';
import {
  readStoredViewMode,
  usePersistedViewMode,
  writeStoredViewMode,
} from '../src/shared/components/view-mode/viewModeStorage';

describe('view mode storage', () => {
  beforeEach(() => localStorage.clear());

  it('remembers the selected mode for the next visit', () => {
    const first = renderHook(() => usePersistedViewMode('page-a', 'feed', ['feed', 'list']));
    act(() => first.result.current[1]('list'));
    first.unmount();

    const second = renderHook(() => usePersistedViewMode('page-a', 'feed', ['feed', 'list']));
    expect(second.result.current[0]).toBe('list');
  });

  it('ignores stored values that the page does not allow', () => {
    writeStoredViewMode('page-b', 'kanban');
    expect(readStoredViewMode('page-b', ['feed', 'list'])).toBeNull();
    const { result } = renderHook(() => usePersistedViewMode('page-b', 'feed', ['feed', 'list']));
    expect(result.current[0]).toBe('feed');
  });

  it('renders a kanban shaped skeleton', () => {
    render(<KanbanViewSkeleton />);
    expect(screen.getByTestId('kanban-view-skeleton')).toHaveAttribute('data-kanban-layout', 'board');
  });
});
