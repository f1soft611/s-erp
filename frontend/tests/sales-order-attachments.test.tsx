import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteCommonFile,
  downloadCommonFile,
  fetchCommonFileBlob,
  fetchCommonFiles,
  uploadCommonFile,
} from '../src/shared/services/commonContentApi';
import { SalesOrderAttachments, SalesOrderAttachmentsReadOnly } from '../src/pages/sales/order/create/components/SalesOrderAttachments';
import { useSalesOrderAttachments } from '../src/pages/sales/order/create/hooks/useSalesOrderAttachments';

vi.mock('../src/shared/services/commonContentApi', () => ({
  fetchCommonFiles: vi.fn(),
  uploadCommonFile: vi.fn(),
  deleteCommonFile: vi.fn(),
  downloadCommonFile: vi.fn(),
  fetchCommonFileBlob: vi.fn(),
}));

const fetchMock = vi.mocked(fetchCommonFiles);
const blobMock = vi.mocked(fetchCommonFileBlob);
const uploadMock = vi.mocked(uploadCommonFile);
const deleteMock = vi.mocked(deleteCommonFile);
const downloadMock = vi.mocked(downloadCommonFile);

const file = (name: string) => new File(['x'], name, { type: 'text/plain' });

function Harness({ orderId, mode }: { orderId: number | null; mode: 'edit' | 'view' }) {
  const attachments = useSalesOrderAttachments(orderId);
  return <SalesOrderAttachments attachments={attachments} orderId={orderId} mode={mode} />;
}

describe('수주 첨부파일', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchMock.mockResolvedValue([]);
    uploadMock.mockResolvedValue({});
    deleteMock.mockResolvedValue(undefined);
    downloadMock.mockResolvedValue(undefined);
    blobMock.mockResolvedValue(new Blob(['img']));
    URL.createObjectURL = vi.fn(() => 'blob:sales-preview');
    URL.revokeObjectURL = vi.fn();
  });

  it('저장된_이미지_첨부는_목록_위_미리보기로_보이고_클릭하면_뷰어가_열린다', async () => {
    fetchMock.mockResolvedValue([
      { fileId: 21, fileName: 'site.png', fileSize: 10, mimeType: 'image/png' },
      { fileId: 22, fileName: 'doc.pdf', fileSize: 10, mimeType: 'application/pdf' },
    ]);
    render(<Harness orderId={300} mode="view" />);
    const open = await screen.findByRole('button', { name: '이미지 미리보기 1: site.png' });
    expect(blobMock).toHaveBeenCalledTimes(1);
    expect(blobMock).toHaveBeenCalledWith('SALES_ORDER', 300, '21');
    // 이미지가 아닌 파일은 썸네일(미리보기 버튼) 없음
    expect(screen.queryByRole('button', { name: '이미지 미리보기 2: doc.pdf' })).not.toBeInTheDocument();
    expect(screen.getByText('doc.pdf')).toBeInTheDocument();
    // 미리보기는 목록 위 영역에만 있고 파일 목록 행 안에는 썸네일이 없다.
    const strip = screen.getByTestId('sales-order-attachment-image-previews');
    expect(strip.querySelectorAll('img')).toHaveLength(1);
    expect(screen.getByTestId('sales-order-attachments-uploaded').querySelector('img')).toBeNull();
    expect(
      strip.compareDocumentPosition(screen.getByTestId('sales-order-attachments-uploaded')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(open);
    const viewer = await screen.findByTestId('image-viewer-canvas');
    expect(viewer.querySelector('img')).toHaveAttribute('src', 'blob:sales-preview');
    expect(viewer.querySelector('img')).toHaveAttribute('alt', 'site.png');
  });

  it('이미지를_받지_못하면_오류_문구를_보인다', async () => {
    blobMock.mockRejectedValue(new Error('x'));
    fetchMock.mockResolvedValue([{ fileId: 41, fileName: 'bad.png', mimeType: 'image/png' }]);
    render(<Harness orderId={300} mode="view" />);
    expect(await screen.findByText('이미지 미리보기를 불러오지 못했습니다.')).toBeInTheDocument();
    expect(screen.getByText('bad.png')).toBeInTheDocument();
  });

  it('mimeType이_없으면_확장자로_이미지_미리보기를_만든다', async () => {
    fetchMock.mockResolvedValue([{ fileId: 31, fileName: 'photo.JPG', fileSize: 10 }]);
    render(<Harness orderId={300} mode="view" />);
    expect(await screen.findByRole('button', { name: '이미지 미리보기 1: photo.JPG' })).toBeInTheDocument();
    expect(blobMock).toHaveBeenCalledWith('SALES_ORDER', 300, '31');
  });

  it('저장_대기_이미지는_로컬_미리보기를_만들고_제거하면_해제한다', async () => {
    render(<Harness orderId={null} mode="edit" />);
    const image = new File(['x'], 'local.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('sales-order-attachment-input'), {
      target: { files: [image, file('memo.txt')] },
    });
    const open = await screen.findByRole('button', { name: '이미지 미리보기 1: local.png' });
    expect(URL.createObjectURL).toHaveBeenCalledWith(image);
    expect(screen.queryByRole('button', { name: '이미지 미리보기 2: memo.txt' })).not.toBeInTheDocument();
    expect(blobMock).not.toHaveBeenCalled();
    fireEvent.click(open);
    expect((await screen.findByTestId('image-viewer-canvas')).querySelector('img')).toHaveAttribute(
      'src',
      'blob:sales-preview',
    );
    fireEvent.click(screen.getByRole('button', { name: '이미지 뷰어 닫기' }));
    fireEvent.click(screen.getAllByRole('button', { name: '첨부 파일 삭제' })[0]);
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:sales-preview'));
  });

  it('refreshKey가_바뀌면_조회_전용_첨부_목록을_다시_조회한다', async () => {
    fetchMock.mockResolvedValueOnce([{ fileId: 1, fileName: 'old.pdf' }]);
    const { rerender } = render(<SalesOrderAttachmentsReadOnly orderId={300} refreshKey={0} />);
    expect(await screen.findByText('old.pdf')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    rerender(<SalesOrderAttachmentsReadOnly orderId={300} refreshKey={0} />);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce([
      { fileId: 1, fileName: 'old.pdf' },
      { fileId: 2, fileName: 'new.pdf' },
    ]);
    rerender(<SalesOrderAttachmentsReadOnly orderId={300} refreshKey={1} />);
    expect(await screen.findByText('new.pdf')).toBeInTheDocument();
    expect(screen.getByText('old.pdf')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('저장_성공_후_대기_파일을_업로드한다', async () => {
    const { result } = renderHook(() => useSalesOrderAttachments(null));
    act(() => result.current.addFiles([file('a.pdf'), file('b.pdf')]));
    expect(result.current.pending).toHaveLength(2);
    expect(uploadMock).not.toHaveBeenCalled();

    let outcome: { uploaded: number; failed: number } | undefined;
    await act(async () => {
      outcome = await result.current.uploadPending(501);
    });

    expect(uploadMock).toHaveBeenCalledTimes(2);
    expect(uploadMock).toHaveBeenNthCalledWith(1, 'SALES_ORDER', 501, expect.objectContaining({ name: 'a.pdf' }));
    expect(uploadMock).toHaveBeenNthCalledWith(2, 'SALES_ORDER', 501, expect.objectContaining({ name: 'b.pdf' }));
    expect(outcome).toEqual({ uploaded: 2, failed: 0 });
    expect(result.current.pending).toHaveLength(0);
    expect(result.current.failed).toHaveLength(0);
  });

  it('업로드_실패_파일은_오류로_남고_재시도된다', async () => {
    uploadMock.mockImplementation(async (_type, _id, f) => {
      if (f.name === 'bad.pdf') throw new Error('허용되지 않는 파일입니다.');
      return {};
    });
    const { result } = renderHook(() => useSalesOrderAttachments(null));
    act(() => result.current.addFiles([file('ok.pdf'), file('bad.pdf')]));

    let outcome: { uploaded: number; failed: number } | undefined;
    await act(async () => {
      outcome = await result.current.uploadPending(502);
    });
    expect(outcome).toEqual({ uploaded: 1, failed: 1 });
    expect(result.current.pending).toHaveLength(0);
    expect(result.current.failed).toHaveLength(1);
    expect(result.current.failed[0].file.name).toBe('bad.pdf');
    expect(result.current.failed[0].errorMessage).toBe('허용되지 않는 파일입니다.');

    uploadMock.mockResolvedValue({});
    await act(async () => {
      outcome = await result.current.retryFailed(502);
    });
    expect(outcome).toEqual({ uploaded: 1, failed: 0 });
    expect(uploadMock).toHaveBeenLastCalledWith('SALES_ORDER', 502, expect.objectContaining({ name: 'bad.pdf' }));
    expect(result.current.failed).toHaveLength(0);
  });

  it('신규_저장_직후_업로드는_수주_id가_없으면_재조회하지_않아_로딩이_남지_않는다', async () => {
    const { result } = renderHook(() => useSalesOrderAttachments(null));
    act(() => result.current.addFiles([file('a.pdf')]));
    await act(async () => {
      await result.current.uploadPending(501);
    });
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });

  it('선택한_파일은_저장_대기_배지로_표시된다', async () => {
    uploadMock.mockRejectedValue(new Error('용량 초과'));
    render(<Harness orderId={null} mode="edit" />);
    const input = screen.getByTestId('sales-order-attachment-input');
    fireEvent.change(input, { target: { files: [file('big.pdf')] } });
    expect(screen.getByText('저장 대기')).toBeInTheDocument();
  });

  it('조회_모드는_삭제_버튼이_없다', async () => {
    fetchMock.mockResolvedValue([{ fileId: 7, fileName: 'ref.pdf', fileSize: 10 }]);
    render(<Harness orderId={300} mode="view" />);
    expect(await screen.findByText('ref.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '첨부 파일 삭제' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '파일 추가' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '첨부 파일 다운로드' }));
    expect(downloadMock).toHaveBeenCalledWith('SALES_ORDER', 300, '7', 'ref.pdf');
  });

  it('대기_파일은_저장_전에_제거할_수_있다', async () => {
    render(<Harness orderId={null} mode="edit" />);
    fireEvent.change(screen.getByTestId('sales-order-attachment-input'), {
      target: { files: [file('a.pdf'), file('b.pdf')] },
    });
    expect(screen.getByText('a.pdf')).toBeInTheDocument();
    expect(screen.getAllByText('저장 대기')).toHaveLength(2);

    fireEvent.click(screen.getAllByRole('button', { name: '첨부 파일 삭제' })[0]);
    expect(screen.queryByText('a.pdf')).not.toBeInTheDocument();
    expect(screen.getByText('b.pdf')).toBeInTheDocument();
    expect(uploadMock).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('이미_올라간_파일은_확인_후_즉시_삭제하고_목록을_갱신한다', async () => {
    fetchMock.mockResolvedValueOnce([{ fileId: 9, fileName: 'old.pdf' }]).mockResolvedValue([]);
    render(<Harness orderId={300} mode="edit" />);
    expect(await screen.findByText('old.pdf')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '첨부 파일 삭제' }));
    fireEvent.click(await screen.findByRole('button', { name: '삭제' }));
    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith('SALES_ORDER', 300, '9'));
    expect(await screen.findByText('첨부파일이 없습니다')).toBeInTheDocument();
  });

  it('목록_조회_실패는_오류를_표시한다', async () => {
    fetchMock.mockRejectedValue(new Error('조회 오류'));
    render(<Harness orderId={300} mode="view" />);
    expect(await screen.findByText('조회 오류')).toBeInTheDocument();
  });
});
