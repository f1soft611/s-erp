import { useEffect, useMemo, useRef, useState } from 'react';

export type AttachmentImageUrlGetter = ((id: string) => string | undefined) & {
  /** 이미지를 받지 못한 파일이면 true. */
  hasFailed: (id: string) => boolean;
};

type AttachmentImageFile = { id: string; mimeType?: string };

const IMAGE_MIME_BY_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
};

/** 서버·브라우저가 mimeType을 주지 않으면 파일 확장자로 이미지 여부를 판단한다. 이미지가 아니면 원래 값을 돌려준다. */
export function inferImageMimeType(
  fileName: string,
  mimeType?: string | null,
): string | undefined {
  if (mimeType) return mimeType;
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  return fileName.includes('.') ? IMAGE_MIME_BY_EXTENSION[extension] : undefined;
}

/**
 * 첨부 이미지 미리보기용 blob 주소. 내려받기 API는 인증이 필요하므로 이미지 첨부를 처음 볼 때
 * fetchBlob으로 받아 주소를 만들고, 받는 동안·실패하면 undefined를 돌려준다.
 * 목록에서 사라진 파일과 언마운트 시 만든 주소를 해제한다.
 */
export function useAttachmentImageUrls(
  files: AttachmentImageFile[],
  fetchBlob: (id: string) => Promise<Blob>,
): AttachmentImageUrlGetter {
  const cache = useRef(new Map<string, string>());
  const failed = useRef(new Set<string>());
  const requested = useRef(new Set<string>());
  const mounted = useRef(true);
  const fetchBlobRef = useRef(fetchBlob);
  fetchBlobRef.current = fetchBlob;
  const [, setVersion] = useState(0);

  useEffect(() => {
    mounted.current = true;
    const urls = cache.current;
    const ids = requested.current;
    const failedIds = failed.current;
    return () => {
      mounted.current = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
      ids.clear();
      failedIds.clear();
    };
  }, []);

  useEffect(() => {
    const images = files.filter((file) => file.mimeType?.startsWith('image/'));
    const liveIds = new Set(images.map((file) => file.id));
    let released = false;
    cache.current.forEach((url, id) => {
      if (liveIds.has(id)) return;
      URL.revokeObjectURL(url);
      cache.current.delete(id);
      released = true;
    });
    requested.current.forEach((id) => {
      if (!liveIds.has(id)) requested.current.delete(id);
    });
    failed.current.forEach((id) => {
      if (!liveIds.has(id)) failed.current.delete(id);
    });
    if (released) setVersion((current) => current + 1);

    images.forEach(({ id }) => {
      if (requested.current.has(id)) return;
      requested.current.add(id);
      fetchBlobRef
        .current(id)
        .then((blob) => {
          if (!mounted.current || !requested.current.has(id)) return;
          cache.current.set(id, URL.createObjectURL(blob));
          setVersion((current) => current + 1);
        })
        .catch(() => {
          // 미리보기를 못 받아도 파일 이름과 내려받기는 계속 쓸 수 있다. 실패 여부만 hasFailed로 알려 준다.
          if (!mounted.current || !requested.current.has(id)) return;
          failed.current.add(id);
          setVersion((current) => current + 1);
        });
    });
  }, [files]);

  return useMemo(
    () =>
      Object.assign((id: string) => cache.current.get(id), {
        hasFailed: (id: string) => failed.current.has(id),
      }),
    [],
  );
}
