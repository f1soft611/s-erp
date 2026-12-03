import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryPage } from '../src/pages/settings/system/history/HistoryPage';
import { getAccessHistory } from '../src/pages/settings/system/history/services/accessHistory.service';
import { getChangeHistory } from '../src/pages/settings/system/history/services/changeHistory.service';
import type { ChangeHistoryRow } from '../src/pages/settings/system/history/types/changeHistory.types';
import { ApiNetworkError } from '../src/shared/services/apiErrors';

vi.mock('../src/pages/settings/system/history/services/accessHistory.service', () => ({
  getAccessHistory: vi.fn(),
}));
vi.mock('../src/pages/settings/system/history/services/changeHistory.service', () => ({
  getChangeHistory: vi.fn(),
}));

const base: ChangeHistoryRow & { changedByLoginId: string | null } = {
  changeHistoryId: 1, moduleCd: 'SALES', docType: 'SALES_ORDER', docTypeNm: '수주', docId: 10, docNo: 'SO-20261201-0001',
  actionCd: 'UPDATE', changedBy: '1', changedByNm: '홍길동', changedByLoginId: 'hong.gd',
  changedAt: '2026-12-01T10:20:30',
  beforeSnapshot: { remark: '이전 비고' }, afterSnapshot: { remark: '새 비고' },
};
const rows: ChangeHistoryRow[] = [
  base,
  { ...base, changeHistoryId: 2, actionCd: 'CREATE', docNo: 'SO-20261201-0002', beforeSnapshot: null, afterSnapshot: { remark: '신규' } },
  { ...base, changeHistoryId: 3, actionCd: 'DELETE', docNo: 'SO-20261201-0003', beforeSnapshot: { remark: '삭제됨' }, afterSnapshot: null },
];
const props = { selectedMenuPermissions: { read: true, create: false, update: false, delete: false, excel: false } };

const mockedChange = vi.mocked(getChangeHistory);
const historyCodeMocks = vi.hoisted(() => ({
  fetchCommonCodeGroups: vi.fn(),
  fetchCommonCodeItems: vi.fn(),
  fetchCommonCodeModuleOptions: vi.fn(),
}));

vi.mock(
  '../src/pages/co/master/common-code/services/commonCodeManagement.service',
  () => historyCodeMocks,
);

async function openChangeTab() {
  render(<HistoryPage {...props} />);
  await waitFor(() => expect(vi.mocked(getAccessHistory)).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('tab', { name: '업무 변경 이력' }));
  await screen.findByText('SO-20261201-0001');
}
const keywordBox = () => screen.getByRole('textbox', { name: '업무 변경 이력 검색' });
const openDetail = () => fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));

describe('이력관리 업무 변경 이력', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getAccessHistory).mockResolvedValue({ items: [], total: 0 });
    mockedChange.mockResolvedValue({ items: rows, total: rows.length });
    historyCodeMocks.fetchCommonCodeGroups.mockResolvedValue([
      { id: 'change-action', groupCode: 'CHANGE_ACTION', useAt: 'Y' },
      { id: 'change-doc-type', groupCode: 'CHANGE_DOC_TYPE', useAt: 'Y' },
      { id: 'change-module', groupCode: 'CHANGE_MODULE', useAt: 'Y' },
    ]);
    historyCodeMocks.fetchCommonCodeItems.mockImplementation((groupId: string) =>
      Promise.resolve(
        groupId === 'change-action'
          ? [{ itemCode: 'UPDATE', itemNm: '변경', sortOrder: 1, useAt: 'Y' }]
          : groupId === 'change-module'
            ? [{ id: 's', itemCode: 'SALES', itemNm: '영업관리', sortOrder: 1, useAt: 'Y' },
              { id: 'm', itemCode: 'MATERIALS', itemNm: '구매자재', sortOrder: 2, useAt: 'Y' }]
            : [{ itemCode: 'SALES_ORDER', itemNm: '수주', parentItemId: 's', sortOrder: 1, useAt: 'Y' },
              { itemCode: 'PURCHASE_ORDER', itemNm: '발주', parentItemId: 'm', sortOrder: 2, useAt: 'Y' }],
      ),
    );
    historyCodeMocks.fetchCommonCodeModuleOptions.mockResolvedValue([
      { value: 'SALES', label: '영업관리' },
      { value: 'MATERIALS', label: '구매자재' },
    ]);
  });

  it('탭을 열면 최근 7일 동안 최신 이력을 페이징 없이 조회한다', async () => {
    await openChangeTab();

    const query = mockedChange.mock.calls[0][0];
    expect(query).toMatchObject({ unpaged: true, recentOnly: true });
    expect((Date.parse(`${query.to}T00:00:00`) - Date.parse(`${query.from}T00:00:00`)) / 86_400_000).toBe(6);
    expect(query).not.toHaveProperty('tenantId');
    expect(query.actionCd).toBeUndefined();
    expect(screen.getByText('등록')).toBeInTheDocument();
    expect(screen.getByText('변경')).toBeInTheDocument();
    expect(screen.getByText('삭제')).toBeInTheDocument();
    expect(screen.getAllByText('홍길동(hong.gd)')).toHaveLength(3);
  });

  it('변경자 ID로 기록된 이력도 서버가 이름과 로그인 ID를 반환하면 함께 표시한다', async () => {
    mockedChange.mockResolvedValue({
      items: [{ ...base, changedBy: '1', changedByNm: '관리자', changedByLoginId: 'admin' }],
      total: 1,
    });

    await openChangeTab();

    expect(screen.getByText('관리자(admin)')).toBeInTheDocument();
  });

  it('최근 이력만 보기 해제 후 전체를 조회하고 초기화하면 다시 켜진다', async () => {
    await openChangeTab();
    openDetail();
    const dialog = screen.getByRole('dialog', { name: '상세 검색' });
    const toggle = within(dialog).getByRole('switch', { name: '최근 이력만 보기' });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(within(dialog).getByRole('button', { name: '조회' }));
    await waitFor(() => expect(mockedChange).toHaveBeenLastCalledWith(expect.objectContaining({ unpaged: true, recentOnly: false })));
    openDetail();
    fireEvent.click(within(screen.getByRole('dialog', { name: '상세 검색' })).getByRole('button', { name: '초기화' }));
    await waitFor(() => expect(mockedChange).toHaveBeenLastCalledWith(expect.objectContaining({ unpaged: true, recentOnly: true })));
  });

  it('기간·모듈·문서 종류·구분·검색어가 요청에 실린다', async () => {
    await openChangeTab();
    fireEvent.change(keywordBox(), { target: { value: 'SO-1' } });
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '2026-11-20' } });
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 종료일/ }), { target: { value: '2026-11-25' } });
    const dialog = screen.getByRole('dialog', { name: '상세 검색' });
    fireEvent.mouseDown(within(dialog).getByLabelText('모듈'));
    fireEvent.click(await screen.findByRole('option', { name: '영업관리' }));
    fireEvent.mouseDown(within(dialog).getByLabelText('문서 종류'));
    fireEvent.click(await screen.findByRole('option', { name: '수주' }));
    fireEvent.mouseDown(within(dialog).getByLabelText('구분'));
    fireEvent.click(await screen.findByRole('option', { name: '변경' }));
    fireEvent.click(within(dialog).getByRole('button', { name: '조회' }));

    await waitFor(() => expect(mockedChange).toHaveBeenCalledTimes(2));
    expect(mockedChange).toHaveBeenLastCalledWith({
      from: '2026-11-20', to: '2026-11-25', moduleCd: 'SALES', docType: 'SALES_ORDER', actionCd: 'UPDATE',
      keyword: 'SO-1', unpaged: true, recentOnly: true,
    });

  });

  it('모듈에 따라 상위코드가 일치하는 문서 종류만 표시하고 변경 시 기존 선택을 지운다', async () => {
      await openChangeTab();
      openDetail();
      const dialog = screen.getByRole('dialog', { name: '상세 검색' });
      fireEvent.mouseDown(within(dialog).getByLabelText('문서 종류'));
      expect(await screen.findByRole('option', { name: '수주' })).toBeInTheDocument();
      expect(screen.getByRole('option', { name: '발주' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('option', { name: '수주' }));
      fireEvent.mouseDown(within(dialog).getByLabelText('모듈'));
      fireEvent.click(await screen.findByRole('option', { name: '구매자재' }));
      fireEvent.mouseDown(within(dialog).getByLabelText('문서 종류'));
      expect(await screen.findByRole('option', { name: '발주' })).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: '수주' })).not.toBeInTheDocument();
      expect(screen.getByRole('option', { name: '전체' })).toHaveAttribute('aria-selected', 'true');
      fireEvent.click(screen.getByRole('option', { name: '발주' }));
      fireEvent.click(within(dialog).getByRole('button', { name: '조회' }));
      await waitFor(() => expect(mockedChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ moduleCd: 'MATERIALS', docType: 'PURCHASE_ORDER' }),
      ));
  });

  it('기간을 비우면 조회하지 않고 검증 메시지 1개만 보인다', async () => {
    await openChangeTab();
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '' } });
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 종료일/ }), { target: { value: '' } });
    fireEvent.click(within(screen.getByRole('dialog', { name: '상세 검색' })).getByRole('button', { name: '조회' }));
    fireEvent.click(screen.getByRole('button', { name: '검색 닫기' }));
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });

    expect(mockedChange).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText(/조회 기간의 시작일과 종료일을 모두 입력해 주세요/)).toHaveLength(1);
  });

  it('31일을 넘는 기간은 조회하지 않는다', async () => {
    await openChangeTab();
    openDetail();
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 시작일/ }), { target: { value: '2026-10-01' } });
    fireEvent.change(screen.getByRole('textbox', { name: /조회 기간 종료일/ }), { target: { value: '2026-12-01' } });
    fireEvent.click(within(screen.getByRole('dialog', { name: '상세 검색' })).getByRole('button', { name: '조회' }));

    expect(mockedChange).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText(/최대 31일/)).toHaveLength(1);
  });

  it('문서번호를 누르면 변경 전/후 비교 대화상자가 열린다', async () => {
    await openChangeTab();

    fireEvent.click(screen.getByRole('button', { name: 'SO-20261201-0001 변경 내용 비교' }));

    const dialog = await screen.findByRole('dialog', { name: '변경 내용 비교' });
    expect(within(dialog).getByText('이전 비고')).toBeInTheDocument();
    expect(within(dialog).getByText('새 비고')).toBeInTheDocument();
    expect(within(dialog).getByText(/SO-20261201-0001/)).toBeInTheDocument();
  });

  it('조회 실패는 상단 메시지로 보여 주고 서버 오류 문구를 그대로 쓴다', async () => {
    await openChangeTab();
    mockedChange.mockRejectedValue(new Error('이력관리 조회 권한이 없습니다.'));
    fireEvent.keyDown(keywordBox(), { key: 'Enter' });

    expect(await screen.findByText('이력관리 조회 권한이 없습니다.')).toBeInTheDocument();
  });

  it('첫 조회가 서버 연결 실패면 본문 오류 화면과 다시 시도를 보여 준다', async () => {
    mockedChange.mockRejectedValue(new ApiNetworkError());
    render(<HistoryPage {...props} />);
    await waitFor(() => expect(vi.mocked(getAccessHistory)).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('tab', { name: '업무 변경 이력' }));

    expect(await screen.findByText(/서버에 연결하지 못했습니다/)).toBeInTheDocument();
  });

  it('헤더의 조회 버튼이 업무 변경 이력 탭에서도 동작한다', async () => {
    await openChangeTab();
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(mockedChange).toHaveBeenCalledTimes(2));
  });
});
