import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { useNotification } from '../src/shared/context/notification';

function Buttons() {
  const { showSuccess, showWarning, showError } = useNotification();
  return <>
    <button type="button" onClick={() => showSuccess('저장했습니다.')}>성공</button>
    <button type="button" onClick={() => showWarning('확인이 필요합니다.')}>경고</button>
    <button type="button" onClick={() => showError('처리하지 못했습니다.')}>오류</button>
  </>;
}

const renderToasts = () => render(<NotificationProvider><Buttons /></NotificationProvider>);

describe('single shared toast', () => {
  afterEach(() => vi.useRealTimers());

  it('replaces the previous toast instead of stacking a second one', async () => {
    renderToasts();
    fireEvent.click(screen.getByRole('button', { name: '성공' }));
    expect(await screen.findByText('저장했습니다.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '오류' }));
    expect(await screen.findByText('처리하지 못했습니다.')).toBeInTheDocument();
    expect(screen.queryByText('저장했습니다.')).not.toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('closes a success toast after 4 seconds and an error toast after 6 seconds', () => {
    vi.useFakeTimers();
    renderToasts();
    fireEvent.click(screen.getByRole('button', { name: '성공' }));
    act(() => { vi.advanceTimersByTime(3900); });
    expect(screen.getByText('저장했습니다.')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1000); });
    act(() => { vi.runOnlyPendingTimers(); });
    expect(screen.queryByText('저장했습니다.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '오류' }));
    act(() => { vi.advanceTimersByTime(5900); });
    expect(screen.getByText('처리하지 못했습니다.')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1000); });
    act(() => { vi.runOnlyPendingTimers(); });
    expect(screen.queryByText('처리하지 못했습니다.')).not.toBeInTheDocument();
  });
});
