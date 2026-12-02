import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PropsWithChildren } from 'react';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { useMaterialImages } from '../src/pages/co/master/materials/image/useMaterialImages';

const service = vi.hoisted(() => ({
  fetchMaterialImages: vi.fn(),
  fetchMaterialImageBlob: vi.fn(),
  uploadMaterialImage: vi.fn(),
  deleteMaterialImage: vi.fn(),
}));
vi.mock('../src/pages/co/master/materials/services/materialImage.service', () => service);

const wrapper = ({ children }: PropsWithChildren) => <NotificationProvider>{children}</NotificationProvider>;
const meta = (imageId: number, materialId = 1, sortSeq = imageId) => ({
  imageId, materialId, fileName: `f${imageId}.png`, contentType: 'image/png', fileSize: 10, sortSeq,
});
const blob = () => new Blob(['x'], { type: 'image/png' });
const png = (name = 'n.png') => new File([new Uint8Array(10)], name, { type: 'image/png' });
let counter = 0;

beforeEach(() => {
  vi.clearAllMocks();
  counter = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:test/${++counter}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  service.fetchMaterialImages.mockResolvedValue([meta(2), meta(1)]);
  service.fetchMaterialImageBlob.mockImplementation(async () => blob());
});
afterEach(() => vi.restoreAllMocks());

describe('useMaterialImages', () => {
  it('does nothing without a material', () => {
    const { result } = renderHook(() => useMaterialImages(null, true), { wrapper });
    expect(service.fetchMaterialImages).not.toHaveBeenCalled();
    expect(result.current.count).toBe(0);
    expect(result.current.images).toEqual([]);
  });

  it('loads only the metadata (the count) while the content is not wanted', async () => {
    const { result } = renderHook(() => useMaterialImages(1, false), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(2));
    expect(service.fetchMaterialImages).toHaveBeenCalledWith(1);
    expect(service.fetchMaterialImageBlob).not.toHaveBeenCalled();
    expect(result.current.images.map((item) => item.meta.imageId)).toEqual([1, 2]);
    expect(result.current.images.every((item) => item.url === '')).toBe(true);
    expect(result.current.loading).toBe(false);
  });

  it('reports the count whenever the list is loaded, including after an upload and a delete', async () => {
    const onCount = vi.fn();
    const { result } = renderHook(() => useMaterialImages(1, false, onCount), { wrapper });
    await waitFor(() => expect(onCount).toHaveBeenCalledWith(1, 2));
    service.uploadMaterialImage.mockResolvedValue(meta(3));
    service.fetchMaterialImages.mockResolvedValue([meta(1), meta(2), meta(3)]);
    await act(async () => { await result.current.add(png()); });
    expect(onCount).toHaveBeenLastCalledWith(1, 3);
    service.deleteMaterialImage.mockResolvedValue(undefined);
    service.fetchMaterialImages.mockResolvedValue([meta(1)]);
    await act(async () => { await result.current.remove(2); });
    expect(onCount).toHaveBeenLastCalledWith(1, 1);
  });

  it('fetches the content once it is wanted, without asking for the list again', async () => {
    const { result, rerender } = renderHook(({ open }) => useMaterialImages(1, open), {
      wrapper, initialProps: { open: false },
    });
    await waitFor(() => expect(result.current.count).toBe(2));
    rerender({ open: true });
    await waitFor(() => expect(result.current.images.every((item) => item.url.startsWith('blob:'))).toBe(true));
    expect(service.fetchMaterialImageBlob).toHaveBeenCalledTimes(2);
    expect(service.fetchMaterialImages).toHaveBeenCalledTimes(1);
  });

  it('revokes the object URLs when the content is no longer wanted and on unmount', async () => {
    const { result, rerender, unmount } = renderHook(({ open }) => useMaterialImages(1, open), {
      wrapper, initialProps: { open: true },
    });
    await waitFor(() => expect(result.current.images.length === 2 && result.current.images.every((item) => item.url !== '')).toBe(true));
    rerender({ open: false });
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2));
    rerender({ open: true });
    await waitFor(() => expect(result.current.images.every((item) => item.url !== '')).toBe(true));
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(4);
  });

  it('drops a late response that belongs to the previously selected material', async () => {
    let releaseFirst: (value: unknown) => void = () => undefined;
    service.fetchMaterialImages.mockImplementation((id: number) => (id === 1
      ? new Promise((resolve) => { releaseFirst = resolve; })
      : Promise.resolve([meta(9, 2)])));
    const { result, rerender } = renderHook(({ id }) => useMaterialImages(id, false), {
      wrapper, initialProps: { id: 1 },
    });
    rerender({ id: 2 });
    await waitFor(() => expect(result.current.images.map((item) => item.meta.imageId)).toEqual([9]));
    await act(async () => { releaseFirst([meta(1), meta(2), meta(3)]); });
    expect(result.current.images.map((item) => item.meta.imageId)).toEqual([9]);
    expect(result.current.count).toBe(1);
  });

  it('clears the images when the selection goes away', async () => {
    const { result, rerender } = renderHook(({ id }: { id: number | null }) => useMaterialImages(id, false), {
      wrapper, initialProps: { id: 1 as number | null },
    });
    await waitFor(() => expect(result.current.count).toBe(2));
    rerender({ id: null });
    await waitFor(() => expect(result.current.count).toBe(0));
  });

  it('uploads, then refreshes the list so the count follows', async () => {
    service.fetchMaterialImages.mockReset();
    service.fetchMaterialImages.mockResolvedValueOnce([meta(1)]).mockResolvedValueOnce([meta(1), meta(5)]);
    service.uploadMaterialImage.mockResolvedValue(meta(5));
    const { result } = renderHook(() => useMaterialImages(1, false), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(1));
    let created: number | null = null;
    await act(async () => { created = await result.current.add(png()); });
    expect(created).toBe(5);
    expect(service.uploadMaterialImage).toHaveBeenCalledWith(1, expect.anything(), 'n.png');
    expect(result.current.count).toBe(2);
    expect(result.current.uploading).toBe(false);
  });

  it('refuses a wrong type without calling the server and reports no new image', async () => {
    const { result } = renderHook(() => useMaterialImages(1, false), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(2));
    let created: number | null = 0;
    await act(async () => { created = await result.current.add(new File(['x'], 'a.gif', { type: 'image/gif' })); });
    expect(created).toBeNull();
    expect(service.uploadMaterialImage).not.toHaveBeenCalled();
  });

  it('keeps the list when the server rejects an upload', async () => {
    service.uploadMaterialImage.mockRejectedValue(new Error('품목당 이미지는 최대 5장까지 등록할 수 있습니다.'));
    const { result } = renderHook(() => useMaterialImages(1, false), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(2));
    let created: number | null = 0;
    await act(async () => { created = await result.current.add(png()); });
    expect(created).toBeNull();
    expect(result.current.count).toBe(2);
    expect(service.fetchMaterialImages).toHaveBeenCalledTimes(1);
  });

  it('deletes and refreshes the list', async () => {
    service.fetchMaterialImages.mockReset();
    service.fetchMaterialImages.mockResolvedValueOnce([meta(1), meta(2)]).mockResolvedValueOnce([meta(2)]);
    service.deleteMaterialImage.mockResolvedValue(undefined);
    const { result } = renderHook(() => useMaterialImages(1, true), { wrapper });
    await waitFor(() => expect(result.current.images.length === 2 && result.current.images.every((item) => item.url !== '')).toBe(true));
    let ok = false;
    await act(async () => { ok = await result.current.remove(1); });
    expect(ok).toBe(true);
    expect(service.deleteMaterialImage).toHaveBeenCalledWith(1, 1);
    await waitFor(() => expect(result.current.images.map((item) => item.meta.imageId)).toEqual([2]));
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it('reports a list failure as an error that can be retried', async () => {
    service.fetchMaterialImages.mockReset();
    service.fetchMaterialImages.mockRejectedValueOnce(new Error('불러오기 실패')).mockResolvedValueOnce([meta(1)]);
    const { result } = renderHook(() => useMaterialImages(1, false), { wrapper });
    await waitFor(() => expect(result.current.error).toBe('불러오기 실패'));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.count).toBe(1));
    expect(result.current.error).toBe('');
  });
});
