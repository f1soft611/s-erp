import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';

beforeAll(() => preloadDashboardPages(), 60_000);

const api = vi.hoisted(() => ({
  apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn(), apiDelete: vi.fn(), apiGetBlob: vi.fn(), apiPostFormData: vi.fn(),
}));
vi.mock('../src/shared/services/apiClient', () => api);

const material = (id: number, name: string) => ({
  materialId: id, tenantId: 9, materialCode: `0000${id}`, materialName: name,
  materialTypeCode: 'RAW', matCataType: '', expiryedStatus: 'NONE',
  safeInvoice: 0, materialWeight: null, expiryedCount: null, parentAt: 'N',
});
const imageMeta = (materialId: number, imageId: number) => ({
  imageId, materialId, fileName: `m${materialId}-${imageId}.png`, contentType: 'image/png', fileSize: 10, sortSeq: imageId,
});
let imagesByMaterial: Record<number, ReturnType<typeof imageMeta>[]> = {};

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:page/1');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  imagesByMaterial = { 12: [imageMeta(12, 1), imageMeta(12, 2), imageMeta(12, 3)], 13: [] };
  api.apiGet.mockImplementation(async (url: string) => {
    const images = /\/materials\/(\d+)\/images$/.exec(url);
    if (images) return { resultList: imagesByMaterial[Number(images[1])] ?? [] };
    if (url.endsWith('/options')) return { resultList: [] };
    if (url.includes('/materials')) return { resultList: [material(12, '사진 있는 품목'), material(13, '사진 없는 품목')] };
    return { resultList: [] };
  });
  api.apiGetBlob.mockImplementation(async () => new Blob(['x'], { type: 'image/png' }));
});

function renderPage(update = true) {
  return render(<ThemeProvider theme={createTheme()}><NotificationProvider>
    <DashboardContent
      selectedModule={{ id: 'co', name: '기준정보', icon: null, tree: [], menus: [] }}
      currentMenuName="품목관리" currentPageKey="materials"
      content={{ title: '품목관리', description: '품목', cards: [], items: [] }}
      selectedMenuPermissions={{ read: true, create: update, update, delete: false, excel: false }}
      isTenantAdmin={update}
    />
  </NotificationProvider></ThemeProvider>);
}

const toggle = () => screen.getByRole('button', { name: /^이미지 (미리보기|등록)/ });
const imageCalls = () => api.apiGet.mock.calls.filter(([url]) => /\/images$/.test(String(url)));

describe('material image preview toggle', () => {
  it('is always enabled and the panel stays closed until it is pressed', async () => {
    renderPage();
    await screen.findByText('사진 있는 품목');
    expect(toggle()).toBeEnabled();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('region', { name: '품목 이미지 미리보기' })).not.toBeInTheDocument();
    expect(imageCalls()).toHaveLength(0);
  });

  it('opens a panel that asks for a selection when no item is selected, and closes again', async () => {
    renderPage();
    await screen.findByText('사진 있는 품목');
    fireEvent.click(toggle());
    expect(await screen.findByRole('region', { name: '품목 이미지 미리보기' })).toBeInTheDocument();
    expect(screen.getByText('품목을 선택하면 이미지가 보입니다.')).toBeInTheDocument();
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle());
    expect(screen.queryByRole('region', { name: '품목 이미지 미리보기' })).not.toBeInTheDocument();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows the image count badge and a "미리보기" label for the selected item without opening the panel or fetching content', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사진 있는 품목'));
    const button = await screen.findByRole('button', { name: '이미지 미리보기, 3장' });
    expect(button).toHaveTextContent('미리보기');
    expect(button.closest('.MuiBadge-root')?.querySelector('.MuiBadge-badge')).toHaveTextContent('3');
    expect(button.closest('.MuiBadge-root')?.querySelector('.MuiBadge-invisible')).toBeNull();
    expect(screen.queryByRole('region', { name: '품목 이미지 미리보기' })).not.toBeInTheDocument();
    expect(api.apiGetBlob).not.toHaveBeenCalled();
  });

  it('hides the badge and switches the label to "등록" for an item without images, and keeps the button usable', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사진 있는 품목'));
    await screen.findByRole('button', { name: '이미지 미리보기, 3장' });
    fireEvent.click(screen.getByText('사진 없는 품목'));
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-label', '이미지 등록'));
    expect(toggle()).toHaveTextContent('등록');
    expect(toggle().closest('.MuiBadge-root')?.querySelector('.MuiBadge-invisible')).not.toBeNull();
    expect(toggle()).toBeEnabled();
    fireEvent.click(toggle());
    expect(await screen.findByText('등록된 이미지가 없습니다.')).toBeInTheDocument();
  });

  it('colors the preview button blue only while the selected item has images', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사진 있는 품목'));
    await screen.findByRole('button', { name: '이미지 미리보기, 3장' });
    const blue = getComputedStyle(toggle()).color;
    fireEvent.click(screen.getByText('사진 없는 품목'));
    await waitFor(() => expect(toggle()).toHaveAttribute('aria-label', '이미지 등록'));
    expect(getComputedStyle(toggle()).color).not.toBe(blue);
  });

  it('closes the open panel with its close button', async () => {
    renderPage();
    await screen.findByText('사진 있는 품목');
    fireEvent.click(toggle());
    const region = await screen.findByRole('region', { name: '품목 이미지 미리보기' });
    fireEvent.click(within(region).getByRole('button', { name: '미리보기 닫기' }));
    expect(screen.queryByRole('region', { name: '품목 이미지 미리보기' })).not.toBeInTheDocument();
    expect(toggle()).toHaveAttribute('aria-pressed', 'false');
  });

  it('fetches the image content only after the panel is opened', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('사진 있는 품목'));
    await screen.findByRole('button', { name: '이미지 미리보기, 3장' });
    expect(api.apiGetBlob).not.toHaveBeenCalled();
    fireEvent.click(toggle());
    await waitFor(() => expect(api.apiGetBlob).toHaveBeenCalledTimes(3));
    expect(api.apiGetBlob).toHaveBeenCalledWith('/api/v1/co/master/materials/12/images/1/content');
    expect(await screen.findByText('이미지 (3/5)')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'm12-1.png' })).toBeInTheDocument();
    expect(imageCalls()).toHaveLength(1);
  });

  it('updates the badge and the panel after an upload and a delete', async () => {
    api.apiPostFormData.mockImplementation(async () => {
      imagesByMaterial[12] = [...imagesByMaterial[12], imageMeta(12, 4)];
      return { item: imageMeta(12, 4) };
    });
    api.apiDelete.mockImplementation(async () => {
      imagesByMaterial[12] = imagesByMaterial[12].filter((entry) => entry.imageId !== 4);
      return {};
    });
    renderPage();
    fireEvent.click(await screen.findByText('사진 있는 품목'));
    await screen.findByRole('button', { name: '이미지 미리보기, 3장' });
    fireEvent.click(toggle());
    await screen.findByText('이미지 (3/5)');

    const file = new File([new Uint8Array(20)], 'new.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('이미지 파일 선택'), { target: { files: [file] } });
    await screen.findByRole('button', { name: '이미지 미리보기, 4장' });
    expect(api.apiPostFormData).toHaveBeenCalledWith('/api/v1/co/master/materials/12/images', expect.any(FormData));
    expect(await screen.findByText('이미지 (4/5)')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'm12-4.png' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(dialog.querySelector('button.MuiButton-contained') as HTMLElement);
    await screen.findByRole('button', { name: '이미지 미리보기, 3장' });
    expect(api.apiDelete).toHaveBeenCalledWith('/api/v1/co/master/materials/12/images/4');
    expect(await screen.findByText('이미지 (3/5)')).toBeInTheDocument();
  });

  it('shows the images read-only for a user who cannot update', async () => {
    renderPage(false);
    fireEvent.click(await screen.findByText('사진 있는 품목'));
    await screen.findByRole('button', { name: '이미지 미리보기, 3장' });
    fireEvent.click(toggle());
    await screen.findByText('이미지 (3/5)');
    expect(screen.queryByRole('button', { name: /이미지 추가/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
  });

  it('remembers that the panel was open for the tab session', async () => {
    const first = renderPage();
    await screen.findByText('사진 있는 품목');
    fireEvent.click(toggle());
    await screen.findByRole('region', { name: '품목 이미지 미리보기' });
    first.unmount();
    renderPage();
    expect(await screen.findByRole('region', { name: '품목 이미지 미리보기' })).toBeInTheDocument();
    expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  });
});
