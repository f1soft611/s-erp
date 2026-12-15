import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ listMyActivities: vi.fn() }));
vi.mock('../src/shared/services/myActivity.service', async () => ({
  ...(await vi.importActual<object>('../src/shared/services/myActivity.service')),
  listMyActivities: mocks.listMyActivities,
}));

import { formatInboxDateTime } from '../src/pages/groupware/shared/utils/formatInboxDateTime';
import { NotificationMyActivityPanel } from '../src/pages/groupware/notifications/NotificationMyActivityPanel';

function Where() {
  const location = useLocation();
  return <div data-testid="where">{location.pathname}|{JSON.stringify(location.state)}</div>;
}

const activity = (patch: Record<string, unknown> = {}) => ({
  kind: 'CHANGE', sourceId: 1, actionCd: 'UPDATE', moduleCd: 'SALES', docType: 'SALES_ORDER', docTypeLabel: '수주',
  docId: 31, docNo: 'SO-20261215-0001', excerpt: null, occurredAt: '2026-12-15T09:00:00', canOpen: true, ...patch,
});

const renderPanel = () => render(<MemoryRouter><NotificationMyActivityPanel /><Where /></MemoryRouter>);

describe('NotificationMyActivityPanel', () => {
  beforeEach(() => {
    mocks.listMyActivities.mockReset();
    mocks.listMyActivities.mockResolvedValue({ items: [activity()], hasNext: false, nextBefore: null });
  });

  it('lists my activities and opens an openable one at the share-link destination', async () => {
    renderPanel();
    fireEvent.click(await screen.findByText('수주을(를) 수정했습니다.'));
    expect(screen.getByText('SO-20261215-0001')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/sales/order/status');
    expect(screen.getByTestId('where')).toHaveTextContent('"paramName":"salesOrderId"');
  });

  it('keeps a record that cannot be opened visible, says so, and does not navigate', async () => {
    mocks.listMyActivities.mockResolvedValue({
      items: [activity({ actionCd: 'DELETE', canOpen: false })], hasNext: false, nextBefore: null,
    });
    renderPanel();
    fireEvent.click(await screen.findByText('수주을(를) 삭제했습니다.'));
    expect(screen.getByText('이동할 수 없는 기록입니다.')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/|null');
  });

  it('shows the time in local time when the server sends a UTC instant', async () => {
    mocks.listMyActivities.mockResolvedValue({
      items: [activity({ occurredAt: '2026-12-15T01:00:00.000+00:00' })], hasNext: false, nextBefore: null,
    });
    renderPanel();
    await screen.findByText('수주을(를) 수정했습니다.');
    expect(screen.getByText(formatInboxDateTime('2026-12-15T01:00:00.000+00:00'))).toBeInTheDocument();
  });

  it('shows a comment excerpt', async () => {
    mocks.listMyActivities.mockResolvedValue({
      items: [activity({ kind: 'COMMENT', actionCd: 'CREATE', excerpt: '확인했습니다' })], hasNext: false, nextBefore: null,
    });
    renderPanel();
    expect(await screen.findByText('수주에 댓글을 작성했습니다.')).toBeInTheDocument();
    expect(screen.getByText('확인했습니다')).toBeInTheDocument();
  });

  it('reloads from the first page when a filter changes', async () => {
    renderPanel();
    await screen.findByText('수주을(를) 수정했습니다.');

    fireEvent.click(screen.getByRole('button', { name: '댓글' }));
    await waitFor(() => expect(mocks.listMyActivities).toHaveBeenLastCalledWith({ kind: 'COMMENT' }, undefined));

    fireEvent.change(screen.getByLabelText('시작일'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('종료일'), { target: { value: '2026-12-15' } });
    await waitFor(() => expect(mocks.listMyActivities).toHaveBeenLastCalledWith(
      { kind: 'COMMENT', from: '2026-12-01', to: '2026-12-15' }, undefined));
  });

  it('does not query a half-filled period', async () => {
    renderPanel();
    await screen.findByText('수주을(를) 수정했습니다.');
    const calls = mocks.listMyActivities.mock.calls.length;
    fireEvent.change(screen.getByLabelText('시작일'), { target: { value: '2026-12-01' } });
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(mocks.listMyActivities.mock.calls.length).toBe(calls);
  });

  it('appends the next page with the cursor, and offers retry on failure and an empty state', async () => {
    mocks.listMyActivities
      .mockResolvedValueOnce({ items: [activity({ sourceId: 1 })], hasNext: true, nextBefore: 'c1' })
      .mockResolvedValueOnce({ items: [activity({ sourceId: 2, actionCd: 'CREATE' })], hasNext: false, nextBefore: null });
    const { unmount } = renderPanel();
    await screen.findByText('수주을(를) 수정했습니다.');
    fireEvent.click(screen.getByRole('button', { name: '더 보기' }));
    expect(await screen.findByText('수주을(를) 등록했습니다.')).toBeInTheDocument();
    expect(mocks.listMyActivities).toHaveBeenLastCalledWith({}, 'c1');
    expect(screen.getByText('수주을(를) 수정했습니다.')).toBeInTheDocument();
    unmount();

    mocks.listMyActivities.mockRejectedValueOnce(new Error('boom'));
    const second = renderPanel();
    expect(await screen.findByText('내 활동을 불러오지 못했습니다.')).toBeInTheDocument();
    mocks.listMyActivities.mockResolvedValueOnce({ items: [], hasNext: false, nextBefore: null });
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('활동 기록이 없습니다.')).toBeInTheDocument();
    second.unmount();
  });
});
