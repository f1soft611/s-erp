import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAttachmentBlob } from '../services/workspace.service';
import type { WorkspaceAttachment } from '../types/workspace.types';

/**
 * 공통 첨부 목록은 이미지 미리보기에 blob 주소를 요구한다. 내려받기 API는 인증이 필요하므로
 * 이미지 첨부를 처음 볼 때 blob으로 받아 주소를 만들고, 받는 동안과 실패하면 undefined를 돌려준다.
 * 화면이 사라질 때 만든 주소를 한꺼번에 해제한다.
 */
export function useWorkspaceAttachmentUrls() {
  const cache = useRef(new Map<string, string>());
  const pending = useRef(new Set<string>());
  const mounted = useRef(true);
  const [, setVersion] = useState(0);

  useEffect(() => {
    mounted.current = true;
    const urls = cache.current;
    return () => {
      mounted.current = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  return useCallback((attachment: WorkspaceAttachment): string | undefined => {
    if (!attachment.type.startsWith('image/')) return undefined;
    const cached = cache.current.get(attachment.fileId);
    if (cached) return cached;
    if (!pending.current.has(attachment.fileId)) {
      pending.current.add(attachment.fileId);
      fetchAttachmentBlob(attachment)
        .then((blob) => {
          if (!mounted.current) return;
          cache.current.set(attachment.fileId, URL.createObjectURL(blob));
          setVersion((current) => current + 1);
        })
        .catch(() => {
          // 미리보기를 못 받아도 파일 이름과 내려받기는 계속 쓸 수 있다.
        });
    }
    return undefined;
  }, []);
}
