import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChangeHistoryDialog } from '../src/shared/components/change-history/ChangeHistoryDialog';

const api = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => api);
afterEach(cleanup);

describe('Works row history', () => {
  it('reads from the table scoped endpoint', async () => {
    api.apiGet.mockResolvedValue({ resultList: [], resultCnt: 0 });
    const { getWorksRowHistory } = await import('../src/pages/groupware/community/works/services/works.service');
    render(<ChangeHistoryDialog open onClose={vi.fn()} docType="WORKS_ROW" docId={9}
      fetchPage={(page, size) => getWorksRowHistory(5, 9, page, size)} />);
    expect(await screen.findByText('변경 이력이 없습니다.')).toBeTruthy();
    await waitFor(() => expect(api.apiGet).toHaveBeenCalledWith(
      '/api/v1/groupware/works/apps/5/rows/9/history?page=1&size=20'));
  });
});
