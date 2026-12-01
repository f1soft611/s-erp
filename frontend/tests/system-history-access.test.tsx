import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryPage } from '../src/pages/settings/system/history/HistoryPage';
import { formatOccurredAt } from '../src/pages/settings/system/history/data/accessHistoryFormat';
import { getAccessHistory } from '../src/pages/settings/system/history/services/accessHistory.service';
import type { AccessLogRow } from '../src/pages/settings/system/history/types/accessHistory.types';
import { ApiNetworkError } from '../src/shared/services/apiErrors';

vi.mock('../src/pages/settings/system/history/services/accessHistory.service', () => ({
  getAccessHistory: vi.fn(),
}));

const base: AccessLogRow = {
  accessLogId: 1, tenantId: 3, eventCd: 'LOGIN_OK', loginCode: 'hong.gd', userNm: '홍길동', menuCode: null,
  menuNm: null, menuUrl: null, failReason: null, ip: '10.0.0.1', userAgent: 'Chrome', occurredAt: '2026-11-30T09:10:11',
};
const rows: AccessLogRow[] = [
  base,
  { ...base, accessLogId: 2, eventCd: 'LOGIN_FAIL', userNm: null, loginCode: 'kim.lock', failReason: 'ACCOUNT_LOCKED' },
  { ...base, accessLogId: 3, eventCd: 'LOGIN_FAIL', userNm: null, loginCode: 'lee.bad', failReason: 'INVALID_CREDENTIALS' },
  { ...base, accessLogId: 4, eventCd: 'MENU_OPEN', userNm: '박메뉴', loginCode: 'park.m', menuCode: 'ST_SYSTEM_POLICY', menuNm: '시스템 정책', menuUrl: '/settings/system/policies' },
];
const normal = { selectedMenuPermissions: { read: true, create: false, update: false, delete: false, excel: false } };
// 이력관리는 자기 테넌트 전용이라 컴포넌트는 역할을 받지 않는다. 예전 호출부가 isPlatformAdmin 을 넘겨도 화면이 같아야 한다.
const legacyPlatformAdminProps = { ...normal, isPlatformAdmin: true } as typeof normal;

const mockedGet = vi.mocked(getAccessHistory);

async function renderPage(props: typeof normal = normal) {
  render(<HistoryPage {...props} />);
  await screen.findByText('홍길동 (hong.gd)');
}
const keywordBox = () => screen.getByRole('textbox', { name: '접속 이력 검색' });
const openDetail = () => fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));

describe('이력관리 접속 이력', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedGet.mockResolvedValue({ items: rows, total: rows.length });
  });

  it('disabledTabsDoNothing: 준비 중 탭을 눌러도 접속 이력이 유지된다', async () => {
    await renderPage();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['접속 이력', '업무 변경 이력 (준비 중)', '메일 발송 이력 (준비 중)']);
    expect(tabs[1]).toBeDisabled();
    expect(tabs[2]).toBeDisabled();
    fireEvent.click(tabs[1]);
    fireEvent.click(tabs[2]);
    expect(screen.getByRole('tab', { name: '접속 이력' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('홍길동 (hong.gd)')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledTimes(1);
  });

  it('최초 조회는 오늘 포함 최근 7일, 1페이지, 20건 단위로 요청한다', async () => {
    await renderPage();
    const query = mockedGet.mock.calls[0][0];
    expect(query).toMatchObject({ page: 1, size: 20 });
    const days = (Date.parse(`${query.to}T00:00:00`) - Date.parse(`${query.from}T00:00:00`)) / 86_400_000;
    expect(days).toBe(6);
    expect(query.eventCd).toBeUndefined();
    expect(query.keyword).toBeUndefined();
    expect(query).not.toHaveProperty('tenantId');
  });

  it('requiresPeriod: 기간을 비우면 조회하지 않고 검증 메시지 1개만 보인다', async () => {
    await renderPage();
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '' } });
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 종료일/ }), { target: { value: '' } });
    fireEvent.click(within(screen.getByRole('dialog', { name: '상세 검색' })).getByRole('button', { name: '조회' }));
    expect(mockedGet).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: '검색 닫기' }));
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText(/조회 기간의 시작일과 종료일을 모두 입력해 주세요/)).toHaveLength(1);
    expect(screen.queryByText(/조회 결과 총/)).not.toBeInTheDocument();
  });

  it('sendsFilterParams: 기간·이벤트·검색어가 요청에 실린다', async () => {
    await renderPage();
    fireEvent.change(keywordBox(), { target: { value: '홍' } });
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '2026-11-20' } });
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 종료일/ }), { target: { value: '2026-11-25' } });
    const dialog = screen.getByRole('dialog', { name: '상세 검색' });
    fireEvent.mouseDown(within(dialog).getByLabelText('구분'));
    fireEvent.click(await screen.findByRole('option', { name: '로그인 실패' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '조회' }));
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(2));
    expect(mockedGet).toHaveBeenLastCalledWith({
      from: '2026-11-20', to: '2026-11-25', eventCd: 'LOGIN_FAIL', keyword: '홍', page: 1, size: 20,
    });
  });

  it('tenantOnlyOwn: 일반 사용자에게 테넌트 입력·컬럼이 없다', async () => {
    await renderPage(normal);
    expect(screen.queryByRole('columnheader', { name: '테넌트' })).not.toBeInTheDocument();
    openDetail();
    expect(screen.queryByLabelText('테넌트 ID')).not.toBeInTheDocument();
    expect(screen.queryByText(/테넌트/)).not.toBeInTheDocument();
  });

  it('tenantOnlyOwn: 플랫폼 관리자여도 테넌트 입력·컬럼이 없고 요청에 tenantId가 없다', async () => {
    await renderPage(legacyPlatformAdminProps);
    expect(screen.queryByRole('columnheader', { name: '테넌트' })).not.toBeInTheDocument();
    openDetail();
    expect(screen.queryByLabelText('테넌트 ID')).not.toBeInTheDocument();
    expect(screen.queryByText(/테넌트/)).not.toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('dialog', { name: '상세 검색' })).getByRole('button', { name: '조회' }));
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(2));
    for (const [query] of mockedGet.mock.calls) expect(query).not.toHaveProperty('tenantId');
  });

  it('showsFailReasonLabels: 실패 사유와 구분, 메뉴명을 한글로 보여 준다', async () => {
    await renderPage();
    expect(screen.getByText('잠긴 계정')).toBeInTheDocument();
    expect(screen.getByText('인증 실패')).toBeInTheDocument();
    expect(screen.getByText('시스템 정책')).toBeInTheDocument();
    expect(screen.getByText('메뉴 진입')).toBeInTheDocument();
    expect(screen.getByText('조회 결과 총 4건입니다.')).toBeInTheDocument();
  });

  it('firstLoadNetworkErrorShowsBoundary: 첫 조회 연결 실패는 본문 오류 화면과 다시 불러오기를 보인다', async () => {
    mockedGet.mockRejectedValueOnce(new ApiNetworkError());
    render(<HistoryPage {...normal} />);
    expect(await screen.findByText(/서버에 연결하지 못했습니다/)).toBeInTheDocument();
    expect(screen.queryByText(/조회 결과/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '접속 이력 다시 불러오기' }));
    expect(await screen.findByText('홍길동 (hong.gd)')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledTimes(2);
  });

  it('laterErrorKeepsDataAndShowsTopMessage: 이후 실패는 데이터를 유지하고 상단 메시지만 보인다', async () => {
    await renderPage();
    mockedGet.mockRejectedValueOnce(new ApiNetworkError());
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    expect(await screen.findByText(/서버에 연결하지 못했습니다/)).toBeInTheDocument();
    expect(screen.getByText('홍길동 (hong.gd)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '접속 이력 다시 불러오기' })).not.toBeInTheDocument();
    expect(screen.queryByText(/조회 결과 총/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(mockedGet).toHaveBeenCalledTimes(2);
  });

  it('noReadPermissionDoesNotCall: 조회 권한이 없으면 API를 호출하지 않고 안내한다', async () => {
    render(<HistoryPage selectedMenuPermissions={{ read: false, create: false, update: false, delete: false }} />);
    expect(await screen.findByText('이력관리 조회 권한이 없습니다.')).toBeInTheDocument();
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('발생시각은 ISO 문자열·오프셋·epoch 숫자를 모두 같은 형식으로 보여 준다', () => {
    expect(formatOccurredAt('2026-11-30T09:10:11')).toBe('2026-11-30 09:10:11');
    expect(formatOccurredAt('2026-11-30 09:10:11.123')).toBe('2026-11-30 09:10:11');
    expect(formatOccurredAt(new Date(2026, 10, 30, 9, 10, 11).getTime())).toBe('2026-11-30 09:10:11');
    expect(formatOccurredAt(new Date(2026, 10, 30, 9, 10, 11).toISOString())).toBe('2026-11-30 09:10:11');
    expect(formatOccurredAt(null)).toBe('');
  });

  it('formatOccurredAt: 범위를 벗어난 epoch·잘못된 날짜는 NaN 없이 원문을 보여 준다', () => {
    expect(formatOccurredAt(8.64e15 + 1)).toBe('8640000000000001');
    expect(formatOccurredAt('99999999999999999999')).toBe('99999999999999999999');
    expect(formatOccurredAt('2026-13-45T99:99:99Z')).not.toMatch(/NaN/);
    expect(formatOccurredAt(Number.NaN)).toBe('');
  });

  it('조회 기간이 yyyy-MM-dd 형식이 아니면 서버에 보내지 않고 검증 메시지를 보인다', async () => {
    await renderPage();
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '2026-13-45' } });
    fireEvent.click(screen.getByRole('button', { name: '검색 닫기' }));
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText(/yyyy-MM-dd 형식의 올바른 날짜/)).toHaveLength(1);
  });

  it('붙여쓴 8자리 날짜는 헤더 조회·Enter 에서도 yyyy-MM-dd 로 바꿔 조회한다', async () => {
    await renderPage();
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '20261120' } });
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 종료일/ }), { target: { value: '20261125' } });
    fireEvent.click(screen.getByRole('button', { name: '검색 닫기' }));
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(2));
    expect(mockedGet).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-11-20', to: '2026-11-25', page: 1 }));
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(3));
    expect(mockedGet).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-11-20', to: '2026-11-25' }));
    expect(screen.queryByText(/yyyy-MM-dd 형식의 올바른 날짜/)).not.toBeInTheDocument();
  });

  it('존재하지 않는 8자리 날짜는 헤더 조회에서도 거부한다', async () => {
    await renderPage();
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '20261340' } });
    fireEvent.click(screen.getByRole('button', { name: '검색 닫기' }));
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText(/yyyy-MM-dd 형식의 올바른 날짜/)).toHaveLength(1);
  });

  it('paging: 2페이지는 같은 조건에 page만 바꿔 요청하고 새 검색은 1페이지로 돌아간다', async () => {
    mockedGet.mockResolvedValue({ items: rows, total: 45 });
    await renderPage();
    const nav = screen.getByRole('navigation', { name: '접속 이력 페이지' });
    expect(within(nav).getAllByRole('button', { name: /page [0-9]/ })).toHaveLength(3);
    fireEvent.change(keywordBox(), { target: { value: '홍' } });
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(2));
    const filters = { ...mockedGet.mock.calls[1][0] };
    expect(filters).toMatchObject({ keyword: '홍', page: 1, size: 20 });
    fireEvent.click(within(screen.getByRole('navigation', { name: '접속 이력 페이지' })).getByRole('button', { name: 'Go to page 2' }));
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(3));
    expect(mockedGet).toHaveBeenLastCalledWith({ ...filters, page: 2 });
    await waitFor(() => expect(screen.getByRole('button', { name: 'page 2' })).toHaveAttribute('aria-current'));
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    await waitFor(() => expect(mockedGet).toHaveBeenCalledTimes(4));
    expect(mockedGet).toHaveBeenLastCalledWith({ ...filters, page: 1 });
    await waitFor(() => expect(screen.getByRole('button', { name: 'page 1' })).toHaveAttribute('aria-current'));
  });

  it('늦게 도착한 이전 요청의 응답은 무시한다', async () => {
    await renderPage();
    const deferred = () => { let resolve!: (value: { items: AccessLogRow[]; total: number }) => void; const promise = new Promise<{ items: AccessLogRow[]; total: number }>((r) => { resolve = r; }); return { promise, resolve }; };
    const slow = deferred();
    const fast = deferred();
    mockedGet.mockReturnValueOnce(slow.promise).mockReturnValueOnce(fast.promise);
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });
    fast.resolve({ items: [{ ...base, accessLogId: 90, userNm: '최신', loginCode: 'new.one' }], total: 1 });
    expect(await screen.findByText('최신 (new.one)')).toBeInTheDocument();
    slow.resolve({ items: [{ ...base, accessLogId: 91, userNm: '이전', loginCode: 'old.one' }], total: 1 });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('이전 (old.one)')).not.toBeInTheDocument();
    expect(screen.getByText('최신 (new.one)')).toBeInTheDocument();
  });

  it('헤더의 조회 버튼이 현재 검색 조건으로 한 번만 조회하고 조회 중에는 비활성이다', async () => {
    await renderPage();
    fireEvent.change(keywordBox(), { target: { value: '홍' } });
    let resolve!: (value: { items: AccessLogRow[]; total: number }) => void;
    mockedGet.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    expect(mockedGet).toHaveBeenCalledTimes(2);
    expect(mockedGet).toHaveBeenLastCalledWith(expect.objectContaining({ keyword: '홍', page: 1, size: 20 }));
    await waitFor(() => expect(screen.getByRole('button', { name: '조회' })).toBeDisabled());
    resolve({ items: rows, total: rows.length });
    await waitFor(() => expect(screen.getByRole('button', { name: '조회' })).toBeEnabled());
  });

  it('조회 권한이 없으면 헤더 조회 버튼도 없다', () => {
    render(<HistoryPage selectedMenuPermissions={{ read: false }} />);
    expect(screen.queryByRole('button', { name: '조회' })).not.toBeInTheDocument();
  });
});
