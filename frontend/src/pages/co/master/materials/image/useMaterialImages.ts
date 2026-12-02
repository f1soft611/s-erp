import { useCallback, useEffect, useRef, useState } from 'react';
import { useNotification } from '../../../../../shared/context/notification';
import type { MaterialImageItem, MaterialImageMeta } from './materialImage';
import {
  deleteMaterialImage,
  fetchMaterialImageBlob,
  fetchMaterialImages,
  uploadMaterialImage,
} from '../services/materialImage.service';
import { prepareMaterialImage } from './resizeMaterialImage';

const messageOf = (cause: unknown, fallback: string) => (cause instanceof Error && cause.message ? cause.message : fallback);
const bySeq = (a: MaterialImageMeta, b: MaterialImageMeta) => a.sortSeq - b.sortSeq || a.imageId - b.imageId;

export type MaterialImagesState = ReturnType<typeof useMaterialImages>;

/**
 * 선택한 품목의 이미지 목록(메타데이터)은 항상 불러오고, 이미지 내용(blob)은 loadContent 가 true 일 때만 받는다.
 * materialId 가 null 이면 아무것도 하지 않는다. 객체 URL 은 내용을 그만 쓰거나 품목이 바뀌거나 언마운트될 때 해제한다.
 */
export function useMaterialImages(
  materialId: number | null,
  loadContent: boolean,
  /** 이미지 목록을 새로 받을 때마다 그 품목의 장수를 알려 준다(그리드의 이미지 아이콘 갱신용). */
  onCount?: (materialId: number, count: number) => void,
) {
  const { showSuccess, showError } = useNotification();
  const [metas, setMetas] = useState<MaterialImageMeta[]>([]);
  const [metaLoading, setMetaLoading] = useState(false);
  const [metaError, setMetaError] = useState('');
  const [contentError, setContentError] = useState('');
  const [urls, setUrls] = useState<Record<number, string>>({});
  const [uploading, setUploading] = useState(false);
  const urlRef = useRef<Record<number, string>>({});
  const inflight = useRef(new Set<number>());
  const version = useRef(0);
  const target = useRef<number | null>(materialId);
  const busy = useRef(false);
  const onCountRef = useRef(onCount);
  useEffect(() => { onCountRef.current = onCount; });

  const releaseUrls = useCallback((keep?: ReadonlySet<number>) => {
    let changed = false;
    Object.keys(urlRef.current).forEach((key) => {
      const id = Number(key);
      if (keep?.has(id)) return;
      URL.revokeObjectURL(urlRef.current[id]);
      delete urlRef.current[id];
      changed = true;
    });
    if (changed) setUrls({ ...urlRef.current });
  }, []);

  const loadMetas = useCallback(async (id: number): Promise<boolean> => {
    const current = version.current;
    setMetaLoading(true);
    setMetaError('');
    try {
      const next = [...await fetchMaterialImages(id)].sort(bySeq);
      if (current !== version.current) return false;
      setMetas(next);
      onCountRef.current?.(id, next.length);
      return true;
    } catch (cause) {
      if (current === version.current) {
        setMetaError(messageOf(cause, '품목 이미지를 불러오지 못했습니다.'));
        setMetas([]);
      }
      return false;
    } finally {
      if (current === version.current) setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    target.current = materialId;
    version.current += 1;
    inflight.current.clear();
    releaseUrls();
    setMetas([]);
    setMetaError('');
    setContentError('');
    setUploading(false);
    setMetaLoading(false);
    busy.current = false;
    if (materialId !== null) void loadMetas(materialId);
    return () => { version.current += 1; };
  }, [materialId, loadMetas, releaseUrls]);

  useEffect(() => () => releaseUrls(), [releaseUrls]);

  useEffect(() => {
    const id = target.current;
    if (!loadContent || id === null) { releaseUrls(); setContentError(''); return; }
    releaseUrls(new Set(metas.map((meta) => meta.imageId)));
    const current = version.current;
    metas.forEach((meta) => {
      if (urlRef.current[meta.imageId] !== undefined || inflight.current.has(meta.imageId)) return;
      inflight.current.add(meta.imageId);
      fetchMaterialImageBlob(id, meta.imageId).then((blob) => {
        if (current !== version.current) return;
        urlRef.current[meta.imageId] = URL.createObjectURL(blob);
        setUrls({ ...urlRef.current });
      }).catch((cause: unknown) => {
        if (current === version.current) setContentError(messageOf(cause, '이미지를 불러오지 못했습니다.'));
      }).finally(() => {
        if (current === version.current) inflight.current.delete(meta.imageId);
      });
    });
  }, [loadContent, metas, releaseUrls]);

  const reload = useCallback(() => {
    if (target.current === null) return;
    setContentError('');
    inflight.current.clear();
    void loadMetas(target.current);
  }, [loadMetas]);

  /** 성공하면 새 이미지 ID 를, 실패하면 null 을 돌려준다(오류는 알림으로 보여 준다). */
  const add = useCallback(async (file: File): Promise<number | null> => {
    const id = target.current;
    if (id === null || busy.current) return null;
    busy.current = true;
    setUploading(true);
    try {
      const prepared = await prepareMaterialImage(file);
      const meta = await uploadMaterialImage(id, prepared.blob, prepared.fileName);
      showSuccess('이미지를 등록했습니다.');
      if (target.current === id) await loadMetas(id);
      return meta.imageId;
    } catch (cause) {
      showError(messageOf(cause, '이미지를 등록하지 못했습니다.'));
      return null;
    } finally {
      busy.current = false;
      if (target.current === id) setUploading(false);
    }
  }, [loadMetas, showError, showSuccess]);

  const remove = useCallback(async (imageId: number): Promise<boolean> => {
    const id = target.current;
    if (id === null || busy.current) return false;
    busy.current = true;
    setUploading(true);
    try {
      await deleteMaterialImage(id, imageId);
      showSuccess('이미지를 삭제했습니다.');
      if (target.current === id) await loadMetas(id);
      return true;
    } catch (cause) {
      showError(messageOf(cause, '이미지를 삭제하지 못했습니다.'));
      return false;
    } finally {
      busy.current = false;
      if (target.current === id) setUploading(false);
    }
  }, [loadMetas, showError, showSuccess]);

  const images: MaterialImageItem[] = metas.map((meta) => ({ meta, url: urls[meta.imageId] ?? '' }));
  const contentLoading = loadContent && !contentError && metas.some((meta) => urls[meta.imageId] === undefined);
  return {
    images,
    count: metas.length,
    loading: metaLoading || contentLoading,
    error: metaError || contentError,
    uploading,
    add,
    remove,
    reload,
  };
}
