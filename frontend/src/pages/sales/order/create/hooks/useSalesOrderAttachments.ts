import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { trackUpload } from '../../../../../shared/components/feed/attachmentUpload';
import { inferImageMimeType } from '../../../../../shared/hooks/useAttachmentImageUrls';
import {
  deleteCommonFile,
  fetchCommonFiles,
  uploadCommonFile,
  type CommonFileItem,
} from '../../../../../shared/services/commonContentApi';

export const SALES_ORDER_FILE_OWNER_TYPE = 'SALES_ORDER' as const;

export type SalesOrderUploadedFile = {
  id: string;
  name: string;
  size?: number;
  mimeType?: string;
};

export type SalesOrderPendingFile = {
  key: string;
  file: File;
  /** 업로드에 실패한 파일만 서버 오류 메시지를 가진다. */
  errorMessage?: string;
};

export type SalesOrderUploadResult = { uploaded: number; failed: number };

const toUploadedFile = (item: CommonFileItem): SalesOrderUploadedFile => {
  const size = Number(item.fileSize);
  return {
    id: String(item.fileId ?? ''),
    name: item.fileName ?? '',
    size: Number.isFinite(size) ? size : undefined,
    mimeType: inferImageMimeType(item.fileName ?? '', item.mimeType ?? item.contentType),
  };
};

const errorMessageOf = (cause: unknown, fallback: string) =>
  cause instanceof Error && cause.message ? cause.message : fallback;

/**
 * 수주 첨부파일(접수방법 근거 자료 등) 상태.
 * 신규 수주는 저장 후에야 id가 생기므로 파일은 pending에 모았다가 uploadPending(저장된 id)로 올린다.
 * 업로드가 실패한 파일은 failed에 남겨 retryFailed로 재시도한다(수주 저장 결과는 되돌리지 않는다).
 */
export function useSalesOrderAttachments(orderId: number | null) {
  const [uploaded, setUploaded] = useState<SalesOrderUploadedFile[]>([]);
  const [pending, setPending] = useState<SalesOrderPendingFile[]>([]);
  const [failed, setFailed] = useState<SalesOrderPendingFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const keySeq = useRef(0);
  const prevOrderId = useRef<number | null>(orderId);
  const latestOrderId = useRef<number | null>(orderId);
  latestOrderId.current = orderId;

  const reload = useCallback(async (targetOrderId: number | null = latestOrderId.current) => {
    if (targetOrderId == null) {
      setUploaded([]);
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const items = await fetchCommonFiles(SALES_ORDER_FILE_OWNER_TYPE, targetOrderId);
      if (latestOrderId.current === targetOrderId) setUploaded(items.map(toUploadedFile));
    } catch (cause) {
      if (latestOrderId.current === targetOrderId) {
        setError(errorMessageOf(cause, '첨부파일을 불러오지 못했습니다.'));
      }
    } finally {
      if (latestOrderId.current === targetOrderId) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // 다른 수주로 바뀌면 대기·실패 파일을 버린다. 신규 저장(null -> id)에서는 유지한다.
    if (prevOrderId.current != null && prevOrderId.current !== orderId) {
      setPending([]);
      setFailed([]);
    }
    prevOrderId.current = orderId;
    void reload(orderId);
  }, [orderId, reload]);

  const addFiles = useCallback((files: File[]) => {
    if (files.length === 0) return;
    setPending((current) => [
      ...current,
      ...files.map((file) => ({ key: `pending-${keySeq.current++}`, file })),
    ]);
  }, []);

  /** 저장 전 대기 파일 또는 실패 파일을 목록에서 뺀다. */
  const removePending = useCallback((key: string) => {
    setPending((current) => current.filter((item) => item.key !== key));
    setFailed((current) => current.filter((item) => item.key !== key));
  }, []);

  const uploadAll = useCallback(
    async (targetOrderId: number, items: SalesOrderPendingFile[]): Promise<SalesOrderUploadResult> => {
      if (items.length === 0) return { uploaded: 0, failed: 0 };
      setUploading(true);
      const failures: SalesOrderPendingFile[] = [];
      let succeeded = 0;
      try {
        for (const item of items) {
          try {
            await trackUpload(item.file, (file) => uploadCommonFile(SALES_ORDER_FILE_OWNER_TYPE, targetOrderId, file));
            succeeded += 1;
          } catch (cause) {
            failures.push({ ...item, errorMessage: errorMessageOf(cause, '업로드에 실패했습니다.') });
          }
        }
      } finally {
        const processed = new Set(items.map((item) => item.key));
        setPending((current) => current.filter((item) => !processed.has(item.key)));
        setFailed((current) => [...current.filter((item) => !processed.has(item.key)), ...failures]);
        setUploading(false);
      }
      // 신규 저장 직후에는 아직 화면의 수주 id가 없어 reload가 로딩만 켜 둘 수 있으므로 현재 수주일 때만 다시 조회한다.
      if (succeeded > 0 && latestOrderId.current === targetOrderId) await reload(targetOrderId);
      return { uploaded: succeeded, failed: failures.length };
    },
    [reload],
  );

  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const failedRef = useRef(failed);
  failedRef.current = failed;

  /** 저장된 수주 id로 대기 파일을 순서대로 올린다. 실패해도 예외를 던지지 않고 결과를 돌려준다. */
  const uploadPending = useCallback(
    (targetOrderId: number) => uploadAll(targetOrderId, pendingRef.current),
    [uploadAll],
  );

  const retryFailed = useCallback(
    (targetOrderId: number) => uploadAll(targetOrderId, failedRef.current),
    [uploadAll],
  );

  /** 이미 올라간 파일을 즉시 삭제하고 목록을 다시 불러온다. 실패하면 예외를 던진다. */
  const removeUploaded = useCallback(
    async (fileId: string) => {
      const targetOrderId = latestOrderId.current;
      if (targetOrderId == null) return;
      await deleteCommonFile(SALES_ORDER_FILE_OWNER_TYPE, targetOrderId, fileId);
      await reload(targetOrderId);
    },
    [reload],
  );

  // 렌더마다 새 객체가 되면 이를 의존하는 handleSave가 매번 바뀌므로 상태가 바뀔 때만 새로 만든다.
  return useMemo(
    () => ({
      uploaded,
      pending,
      failed,
      loading,
      error,
      uploading,
      addFiles,
      removePending,
      uploadPending,
      retryFailed,
      removeUploaded,
      reload,
    }),
    [uploaded, pending, failed, loading, error, uploading, addFiles, removePending, uploadPending, retryFailed, removeUploaded, reload],
  );
}

export type SalesOrderAttachmentsController = ReturnType<typeof useSalesOrderAttachments>;
