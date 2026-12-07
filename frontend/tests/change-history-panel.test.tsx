import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChangeDiffView } from '../src/shared/components/change-history/ChangeDiffView';
import { ChangeHistoryPanel } from '../src/shared/components/change-history/ChangeHistoryPanel';
import { getDocumentChangeHistory } from '../src/shared/services/changeHistory.service';
import type { ChangeHistoryRow } from '../src/shared/types/changeHistory';

vi.mock('../src/shared/services/changeHistory.service', () => ({
  getDocumentChangeHistory: vi.fn(),
}));

const mockedGet = vi.mocked(getDocumentChangeHistory);

type RowWithLoginId = ChangeHistoryRow & { changedByLoginId: string | null };

const row = (patch: Partial<RowWithLoginId>): RowWithLoginId => ({
  changeHistoryId: 1, moduleCd: 'SALES', docType: 'SALES_ORDER', docTypeNm: '수주', docId: 10, docNo: 'SO-1',
  actionCd: 'UPDATE', changedBy: '1', changedByNm: '홍길동', changedByLoginId: 'hong.gd',
  changedAt: '2026-12-01T10:20:30',
  beforeSnapshot: { remark: '이전 비고', status: '수주등록', details: [{ lineNo: 1, orderQty: '2.00' }] },
  afterSnapshot: { remark: '새 비고', status: '수주등록', details: [{ lineNo: 1, orderQty: '3.00' }] },
  ...patch,
});

describe('ChangeHistoryPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('문서 종류·ID로 1페이지 20건을 조회하고 행마다 액션·변경 시각·변경자를 보여 준다', async () => {
    mockedGet.mockResolvedValue({
      items: [row({ changeHistoryId: 2 }), row({ changeHistoryId: 1, actionCd: 'CREATE', beforeSnapshot: null })],
      total: 2,
    });

    render(<ChangeHistoryPanel docType="SALES_ORDER" docId={10} />);

    expect(await screen.findByText('변경')).toBeInTheDocument();
    expect(screen.getByText('등록')).toBeInTheDocument();
    expect(mockedGet).toHaveBeenCalledWith('SALES_ORDER', 10, 1, 20);
    expect(screen.getAllByText('2026-12-01 10:20:30')).toHaveLength(2);
    expect(screen.getAllByText('홍길동(hong.gd)')).toHaveLength(2);
  });

  it('변경자 이름과 로그인 ID를 함께 표시한다', async () => {
    mockedGet.mockResolvedValue({
      items: [row({ changedBy: '1', changedByNm: '관리자', changedByLoginId: 'admin' })],
      total: 1,
    });

    render(<ChangeHistoryPanel docType="WORK_STANDARD" docId={10} />);

    expect(await screen.findByText('관리자(admin)')).toBeInTheDocument();
  });

  it('이력을 펼치면 변경 전/후 비교가 보이고 변경 없는 항목은 기본으로 숨겨진다', async () => {
    mockedGet.mockResolvedValue({ items: [row({})], total: 1 });
    render(<ChangeHistoryPanel docType="SALES_ORDER" docId={10} />);

    fireEvent.click(await screen.findByRole('button', { name: /변경 이력/ }));

    const table = await screen.findByRole('table', { name: '변경 내용 비교' });
    expect(within(table).getByText('비고')).toBeInTheDocument();
    expect(within(table).getByText('이전 비고')).toBeInTheDocument();
    expect(within(table).getByText('새 비고')).toBeInTheDocument();
    expect(within(table).getByText('품목 1행 · 주문수량')).toBeInTheDocument();
    expect(within(table).queryByText('수주상태')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: '변경 없음 숨기기' }));
    expect(within(table).getByText('수주상태')).toBeInTheDocument();
  });

  it('이력이 없으면 안내 문구를 보여 준다', async () => {
    mockedGet.mockResolvedValue({ items: [], total: 0 });
    render(<ChangeHistoryPanel docType="SALES_ORDER" docId={10} />);
    expect(await screen.findByText('변경 이력이 없습니다.')).toBeInTheDocument();
  });

  it('조회가 실패하면 패널 안에 서버 오류 문구를 보여 주고 빈 목록 안내는 숨긴다', async () => {
    mockedGet.mockRejectedValue(new Error('접근 권한이 없습니다.'));
    render(<ChangeHistoryPanel docType="SALES_ORDER" docId={10} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('접근 권한이 없습니다.');
    expect(screen.queryByText('변경 이력이 없습니다.')).not.toBeInTheDocument();
  });

  it('오류에 메시지가 없으면 기본 문구를 쓴다', async () => {
    mockedGet.mockRejectedValue('boom');
    render(<ChangeHistoryPanel docType="SALES_ORDER" docId={10} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('변경 이력을 조회하지 못했습니다.');
  });

  it('총 건수가 20건을 넘으면 페이지 이동으로 다음 페이지를 조회한다', async () => {
    mockedGet.mockResolvedValue({ items: [row({})], total: 45 });
    render(<ChangeHistoryPanel docType="SALES_ORDER" docId={10} />);
    await screen.findByText('변경');

    fireEvent.click(screen.getByRole('button', { name: /page 2|2 페이지|Go to page 2/i }));

    await waitFor(() => expect(mockedGet).toHaveBeenLastCalledWith('SALES_ORDER', 10, 2, 20));
  });
});

describe('ChangeDiffView', () => {
  it('긴 텍스트는 2줄 말줄임과 전체값 툴팁을 적용한다', async () => {
    const text = '매우 긴 변경 내용 '.repeat(20).trimEnd();
    render(<ChangeDiffView before={{ remark: text }} after={{ remark: '변경됨' }} />);

    const before = screen.getByText(text, { exact: true });
    expect(before).toBeInTheDocument();
    expect(before).toHaveStyle({ WebkitLineClamp: '2', overflow: 'hidden' });

    fireEvent.mouseOver(before);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
  });

  it('Base64 이미지 값은 원문 대신 이미지 미리보기로 표시한다', () => {
    const image = 'data:image/png;base64,aGVsbG8=';
    render(<ChangeDiffView before={{ processImage: image }} after={{ processImage: null }} />);

    const preview = screen.getByRole('img', { name: '변경 전 이미지 미리보기' });
    expect(preview).toHaveAttribute('src', image);
    expect(preview).toHaveStyle({ maxWidth: '160px', maxHeight: '120px' });
    expect(screen.queryByText(image)).not.toBeInTheDocument();
  });

  it('Base64 SVG 이미지도 원문 대신 이미지 미리보기로 표시한다', () => {
    const image = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==';
    render(<ChangeDiffView before={{ processImage: image }} after={null} />);

    expect(screen.getByRole('img', { name: '변경 전 이미지 미리보기' })).toHaveAttribute('src', image);
    expect(screen.queryByText(image)).not.toBeInTheDocument();
  });

  it('문서 종류를 알면 JSON 키 대신 화면 컬럼명을 보여 주고 원래 키는 툴팁으로 둔다', () => {
    render(<ChangeDiffView docType="SALES_ORDER" before={{ remark: 'a', orderNo: 'SO-1' }} after={{ remark: 'b', orderNo: 'SO-1' }} />);
    const table = screen.getByRole('table', { name: '변경 내용 비교' });
    expect(within(table).getByText('비고')).toHaveAttribute('title', 'remark');
    expect(within(table).queryByText('remark')).not.toBeInTheDocument();
  });

  it('ID·시스템 키는 등록처럼 모두 추가인 경우에도 보이지 않고 건수에도 포함하지 않는다', () => {
    render(<ChangeDiffView docType="SALES_ORDER" before={null}
      after={{ salesOrderId: 1, tenantId: 71, customerId: 10, orderNo: 'SO-1', details: [{ salesOrderDetailId: 5, lineNo: 1, materialId: 20, materialName: '볼트' }] }} />);
    const table = screen.getByRole('table', { name: '변경 내용 비교' });
    expect(within(table).getByText('수주번호')).toBeInTheDocument();
    expect(within(table).getByText('품목 1행 · 품목명')).toBeInTheDocument();
    for (const hidden of ['수주 ID', '테넌트', '거래처 ID', '품목 ID', 'salesOrderId', 'tenantId']) {
      expect(within(table).queryByText(hidden)).not.toBeInTheDocument();
    }
    expect(screen.getByText('변경된 항목 2개 / 전체 2개')).toBeInTheDocument();
  });

  it('등록되지 않은 키는 원래 키 그대로 보여 준다', () => {
    render(<ChangeDiffView docType="SALES_ORDER" before={{ newField: 1 }} after={{ newField: 2 }} />);
    expect(within(screen.getByRole('table', { name: '변경 내용 비교' })).getByText('newField')).toBeInTheDocument();
  });

  it('출하계획 상세 필드를 한국어로 표시하고 프로필 이미지 경로는 숨긴다', () => {
    render(<ChangeDiffView docType="SALES_DELIVERY_PLAN"
      before={{ createdByProfileImage: 'before-image', details: [{ lineNo: 1 }, { lineNo: 2, remainingQty: 4 }] }}
      after={{ createdByProfileImage: 'after-image', details: [{ lineNo: 1 }, { lineNo: 2, remainingQty: 3 }] }} />);
    const table = screen.getByRole('table', { name: '변경 내용 비교' });
    expect(within(table).getByText('출하계획 품목 2행 · 출하잔량')).toBeInTheDocument();
    expect(within(table).queryByText('remainingQty')).not.toBeInTheDocument();
    expect(within(table).queryByText('createdByProfileImage')).not.toBeInTheDocument();
    expect(within(table).queryByText('before-image')).not.toBeInTheDocument();
  });

  it('변경 비교 표는 이름과 값 열을 읽을 수 있는 최소 너비로 유지한다', () => {
    render(<ChangeDiffView before={{ remark: 'before' }} after={{ remark: 'after' }} />);
    const table = screen.getByRole('table', { name: '변경 내용 비교' });
    expect(table).toHaveStyle({ minWidth: '680px', tableLayout: 'fixed' });
  });

  it('등록처럼 before가 없으면 모든 항목이 추가로 표시된다', () => {
    render(<ChangeDiffView before={null} after={{ remark: '신규' }} />);
    const table = screen.getByRole('table', { name: '변경 내용 비교' });
    expect(within(table).getByText('추가')).toBeInTheDocument();
    expect(within(table).getByText('신규')).toBeInTheDocument();
  });

  it('변경이 하나도 없으면 안내 문구를 보여 준다', () => {
    render(<ChangeDiffView before={{ a: 1 }} after={{ a: 1 }} />);
    expect(screen.getByText('변경된 항목이 없습니다.')).toBeInTheDocument();
  });
});
