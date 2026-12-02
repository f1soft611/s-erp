import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import { MaterialImagePreviewPanel } from '../src/pages/co/master/materials/image/MaterialImagePreviewPanel';
import type { MaterialImageItem } from '../src/pages/co/master/materials/image/materialImage';
import type { MaterialImagesState } from '../src/pages/co/master/materials/image/useMaterialImages';

const item = (imageId: number, url = `blob:x/${imageId}`): MaterialImageItem => ({
  meta: { imageId, materialId: 1, fileName: `f${imageId}.png`, contentType: 'image/png', fileSize: 10, sortSeq: imageId },
  url,
});

function makeState(images: MaterialImageItem[], overrides: Partial<MaterialImagesState> = {}): MaterialImagesState {
  return {
    images, count: images.length, loading: false, error: '', uploading: false,
    add: vi.fn(async () => 99), remove: vi.fn(async () => true), reload: vi.fn(), ...overrides,
  };
}

function renderPanel(state: MaterialImagesState, props: Partial<Parameters<typeof MaterialImagePreviewPanel>[0]> = {}) {
  return render(<ThemeProvider theme={createTheme()}>
    <MaterialImagePreviewPanel state={state} canEdit unsavedNew={false}
      target={{ materialId: 1, label: '000001 샘플' }} {...props} />
  </ThemeProvider>);
}

describe('MaterialImagePreviewPanel close button', () => {
  it('shows a close button only when a close handler is given', () => {
    const onClose = vi.fn();
    const { unmount } = renderPanel(makeState([item(1)]), { onClose });
    fireEvent.click(screen.getByRole('button', { name: '미리보기 닫기' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    renderPanel(makeState([item(1)]));
    expect(screen.queryByRole('button', { name: '미리보기 닫기' })).not.toBeInTheDocument();
  });
});

describe('MaterialImagePreviewPanel states', () => {
  it('asks for a selection when nothing is selected', () => {
    renderPanel(makeState([]), { target: null });
    expect(screen.getByRole('region', { name: '품목 이미지 미리보기' })).toBeInTheDocument();
    expect(screen.getByText('품목을 선택하면 이미지가 보입니다.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /이미지 추가/ })).not.toBeInTheDocument();
  });

  it('tells the user to save a new row first', () => {
    renderPanel(makeState([]), { target: null, unsavedNew: true });
    expect(screen.getByText('저장 후 이미지를 등록할 수 있습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /이미지 추가/ })).not.toBeInTheDocument();
  });

  it('shows a loading indicator while images are being fetched', () => {
    renderPanel(makeState([item(1, '')], { loading: true }));
    expect(screen.getByRole('status')).toHaveTextContent('이미지를 불러오는 중입니다.');
  });

  it('shows the error with a retry button', () => {
    const state = makeState([], { error: '불러오기 실패' });
    renderPanel(state);
    expect(screen.getByText('불러오기 실패')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(state.reload).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /이미지 추가/ })).toBeDisabled();
  });

  it('shows an empty message and lets an editor add the first image', () => {
    renderPanel(makeState([]));
    expect(screen.getByText('등록된 이미지가 없습니다.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /이미지 추가/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
    expect(screen.getByText('000001 샘플')).toBeInTheDocument();
  });

  it('shows the count in the header and the first image', () => {
    renderPanel(makeState([item(1), item(2)]));
    expect(screen.getByText('이미지 (2/5)')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'f1.png' })).toHaveAttribute('src', 'blob:x/1');
    expect(screen.getByText('1/2')).toBeInTheDocument();
  });
});

describe('MaterialImagePreviewPanel permissions and limits', () => {
  it('hides add and delete for a read-only user but still shows the image', () => {
    renderPanel(makeState([item(1)]), { canEdit: false });
    expect(screen.queryByRole('button', { name: /이미지 추가/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'f1.png' })).toBeInTheDocument();
    expect(screen.getByText(/조회만 할 수 있습니다/)).toBeInTheDocument();
  });

  it('blocks adding the sixth image and explains why', () => {
    renderPanel(makeState([1, 2, 3, 4, 5].map((id) => item(id))));
    expect(screen.getByRole('button', { name: /이미지 추가/ })).toBeDisabled();
    expect(screen.getByText('품목당 이미지는 최대 5장까지 등록할 수 있습니다.')).toBeInTheDocument();
  });

  it('disables the actions while an upload is running', () => {
    renderPanel(makeState([item(1)], { uploading: true }));
    expect(screen.getByRole('button', { name: /이미지 추가/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
  });

  it('accepts only the allowed image types in the file chooser', () => {
    renderPanel(makeState([]));
    expect(screen.getByLabelText('이미지 파일 선택')).toHaveAttribute('accept', 'image/png,image/jpeg,image/webp');
  });

  it('adds the chosen file through the shared state', async () => {
    const state = makeState([item(1)]);
    renderPanel(state);
    const file = new File([new Uint8Array(5)], 'n.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('이미지 파일 선택'), { target: { files: [file] } });
    await waitFor(() => expect(state.add).toHaveBeenCalledWith(file));
  });
});

describe('MaterialImagePreviewPanel browsing and deleting', () => {
  it('pages through the images with previous/next and thumbnails', () => {
    renderPanel(makeState([item(1), item(2), item(3)]));
    fireEvent.click(screen.getByRole('button', { name: '다음 이미지' }));
    expect(screen.getByRole('img', { name: 'f2.png' })).toBeInTheDocument();
    expect(screen.getByText('2/3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '이전 이미지' }));
    fireEvent.click(screen.getByRole('button', { name: '이전 이미지' }));
    expect(screen.getByRole('img', { name: 'f3.png' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '2번째 이미지 보기' }));
    expect(screen.getByRole('img', { name: 'f2.png' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2번째 이미지 보기' })).toHaveAttribute('aria-current', 'true');
  });

  it('hides the paging controls when there is a single image', () => {
    renderPanel(makeState([item(1)]));
    expect(screen.queryByRole('button', { name: '다음 이미지' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '1번째 이미지 보기' })).not.toBeInTheDocument();
  });

  it('opens the zoom dialog when the image is clicked', async () => {
    renderPanel(makeState([item(1), item(2)]));
    fireEvent.click(screen.getByRole('button', { name: '이미지 확대 보기' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/이미지 확대 · f1\.png \(1\/2\)/)).toBeInTheDocument();
  });

  it('asks before deleting and deletes the shown image only when confirmed', async () => {
    const state = makeState([item(1), item(2)]);
    renderPanel(state);
    fireEvent.click(screen.getByRole('button', { name: '다음 이미지' }));
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('"f2.png" 이미지를 삭제하시겠습니까?')).toBeInTheDocument();
    expect(state.remove).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(state.remove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    const again = await screen.findByRole('dialog');
    fireEvent.click(within(again).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(state.remove).toHaveBeenCalledWith(2));
  });
});
