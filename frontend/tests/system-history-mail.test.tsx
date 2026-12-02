import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryPage } from '../src/pages/settings/system/history/HistoryPage';
import { getMailHistory } from '../src/pages/settings/system/history/services/mailHistory.service';
import { apiGet } from '../src/shared/services/apiClient';
import { ApiNetworkError } from '../src/shared/services/apiErrors';

const mockedApiGet = vi.hoisted(() => vi.fn());
const commonCodeMocks = vi.hoisted(() => ({
  fetchCommonCodeGroups: vi.fn(),
  fetchCommonCodeItems: vi.fn(),
  fetchCommonCodeModuleOptions: vi.fn(),
}));

vi.mock('../src/shared/services/apiClient', () => ({
  apiGet: mockedApiGet,
  apiPost: vi.fn(),
}));
vi.mock(
  '../src/pages/co/master/common-code/services/commonCodeManagement.service',
  () => commonCodeMocks,
);
vi.mock('../src/pages/settings/system/history/services/accessHistory.service', () => ({
  getAccessHistory: vi.fn().mockResolvedValue({ items: [], total: 0 }),
}));

const permissions = { read: true, create: false, update: false, delete: false, excel: true };
const mailRow = {
  mailId: 32,
  mailTypeCd: 'DOCUMENT_SHARE',
  recipientName: '홍길동',
  recipientEmail: 'hong@example.com',
  subject: '공유 문서 안내',
  statusCd: 'SENT',
  failReason: null,
  sentAt: '2026-11-30T09:10:11',
  createdAt: '2026-11-30T09:10:10',
  receiptStatus: 'LINK_CONFIRMED',
};
const mockedGet = vi.mocked(getMailHistory);

describe('이력관리 메일 발송 이력', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    commonCodeMocks.fetchCommonCodeGroups.mockResolvedValue([
      { id: 'mail-status', groupCode: 'MAIL_STATUS', useAt: 'Y' },
      { id: 'mail-type', groupCode: 'MAIL_TYPE', useAt: 'Y' },
    ]);
    commonCodeMocks.fetchCommonCodeItems.mockImplementation((groupId: string) =>
      Promise.resolve(
        groupId === 'mail-status'
          ? [{ itemCode: 'SENT', itemNm: '발송 완료', sortOrder: 1, useAt: 'Y' }]
          : [{ itemCode: 'DOCUMENT_SHARE', itemNm: '문서 공유', sortOrder: 1, useAt: 'Y' }],
      ),
    );
    commonCodeMocks.fetchCommonCodeModuleOptions.mockResolvedValue([]);
    mockedApiGet.mockImplementation((path: string) => Promise.resolve(
      path.includes('/system/mail-history')
        ? { resultList: [mailRow], resultCnt: 21 }
        : { resultList: [], resultCnt: 0 },
    ));
  });

  it('메일 발송 이력을 페이지 구분 없이 표시한다', async () => {
    render(<HistoryPage selectedMenuPermissions={permissions} />);
    fireEvent.click(screen.getByRole('tab', { name: '메일 발송 이력' }));

    expect(await screen.findByText('공유 문서 안내')).toBeInTheDocument();
    expect(screen.getByText('홍길동 · hong@example.com')).toBeInTheDocument();
    expect(screen.getByText('발송 완료')).toBeInTheDocument();
    expect(screen.getByText('링크 접속 확인')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '메일 발송 이력 페이지' })).not.toBeInTheDocument();
    expect(mockedApiGet).toHaveBeenCalledWith(expect.stringContaining('unpaged=true'));

    fireEvent.change(screen.getByRole('textbox', { name: '메일 발송 이력 검색' }), {
      target: { value: 'hong@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(mockedApiGet).toHaveBeenLastCalledWith(
      expect.stringContaining('recipient=hong%40example.com'),
    ));

  });

  it('첫 조회는 오늘을 포함한 최근 7일 기간으로 요청한다', async () => {
    render(<HistoryPage selectedMenuPermissions={permissions} />);
    fireEvent.click(screen.getByRole('tab', { name: '메일 발송 이력' }));

    expect(await screen.findByText('공유 문서 안내')).toBeInTheDocument();
    const request = mockedApiGet.mock.calls
      .map(([path]) => path)
      .find((path) => path.includes('/system/mail-history'));
    expect(request).toBeDefined();
    const query = new URLSearchParams(request?.split('?')[1]);
    const from = query.get('from');
    const to = query.get('to');
    if (!from || !to) throw new Error('Default mail-history request must include both period dates.');
    expect(from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`)) / 86_400_000).toBe(6);
  });

  it('메일 기간이 비면 상세검색과 빠른 조회를 차단하고 필수 안내를 표시한다', async () => {
    render(<HistoryPage selectedMenuPermissions={permissions} />);
    fireEvent.click(screen.getByRole('tab', { name: '메일 발송 이력' }));
    expect(await screen.findByText('공유 문서 안내')).toBeInTheDocument();
    const initialRequestCount = mockedApiGet.mock.calls.filter(([path]) => path.includes('/system/mail-history')).length;

    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    const dialog = screen.getByRole('dialog', { name: '상세 검색' });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '조회' }));
    expect(await within(dialog).findByText('필수 입력입니다.')).toBeInTheDocument();
    expect(mockedApiGet.mock.calls.filter(([path]) => path.includes('/system/mail-history'))).toHaveLength(initialRequestCount);

    fireEvent.click(within(dialog).getByRole('button', { name: '검색 닫기' }));
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    expect(await screen.findByText('조회 기간의 시작일과 종료일을 모두 입력해 주세요.')).toBeInTheDocument();
    expect(mockedApiGet.mock.calls.filter(([path]) => path.includes('/system/mail-history'))).toHaveLength(initialRequestCount);
  });

  it('메일 기간이 31일을 넘으면 빠른 조회를 차단한다', async () => {
    render(<HistoryPage selectedMenuPermissions={permissions} />);
    fireEvent.click(screen.getByRole('tab', { name: '메일 발송 이력' }));
    expect(await screen.findByText('공유 문서 안내')).toBeInTheDocument();
    const count = mockedApiGet.mock.calls.filter(([path]) => path.includes('/system/mail-history')).length;
    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    const dialog = screen.getByRole('dialog', { name: '상세 검색' });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '2026-10-01' } });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /조회 기간 종료일/ }), { target: { value: '2026-12-01' } });
    fireEvent.click(within(dialog).getByRole('button', { name: '검색 닫기' }));
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    expect(await screen.findByText(/최대 31일/)).toBeInTheDocument();
    expect(mockedApiGet.mock.calls.filter(([path]) => path.includes('/system/mail-history'))).toHaveLength(count);
  });

  it('상세검색 초기화는 최근 7일 기간을 복원하고 첫 페이지를 조회한다', async () => {
    render(<HistoryPage selectedMenuPermissions={permissions} />);
    fireEvent.click(screen.getByRole('tab', { name: '메일 발송 이력' }));
    expect(await screen.findByText('공유 문서 안내')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    const dialog = screen.getByRole('dialog', { name: '상세 검색' });
    fireEvent.click(within(dialog).getByRole('button', { name: '초기화' }));
    await waitFor(() => expect(
      mockedApiGet.mock.calls.filter(([path]) => path.includes('/system/mail-history')),
    ).toHaveLength(2));
    const request = mockedApiGet.mock.calls
      .map(([path]) => path)
      .filter((path) => path.includes('/system/mail-history'))
      .slice(-1)[0];
    const query = new URLSearchParams(request?.split('?')[1]);
    const from = query.get('from');
    const to = query.get('to');
    if (!from || !to) throw new Error('Reset mail-history request must include both period dates.');
    expect(from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`)) / 86_400_000).toBe(6);
    expect(query.get('unpaged')).toBe('true');
  });

  it('빈 조회 조건은 생략하고 입력된 기존 API 조건만 전달한다', async () => {
    await mockedGet({
      from: '2026-11-01',
      statusCd: 'FAILED',
      recipient: 'failed@example.com',
      mailTypeCd: 'DOCUMENT_SHARE',
      pageIndex: 2,
      pageUnit: 20,
    });

    const request = vi.mocked(apiGet).mock.calls[0][0];
    expect(request).toContain('from=2026-11-01');
    expect(request).toContain('statusCd=FAILED');
    expect(request).toContain('recipient=failed%40example.com');
    expect(request).toContain('mailTypeCd=DOCUMENT_SHARE');
    expect(request).toContain('pageIndex=2');
    expect(request).not.toContain('to=');
  });

  it('첫 네트워크 오류는 메일 탭 본문 재시도 화면으로 표시한다', async () => {
    mockedApiGet.mockRejectedValueOnce(new ApiNetworkError());
    render(<HistoryPage selectedMenuPermissions={permissions} />);
    fireEvent.click(screen.getByRole('tab', { name: '메일 발송 이력' }));

    expect(await screen.findByText(/서버에 연결하지 못했습니다/)).toBeInTheDocument();
  });
});
