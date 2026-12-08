import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, Typography } from '@mui/material';
import AttachFileOutlinedIcon from '@mui/icons-material/AttachFileOutlined';
import { AttachmentImagePreviewStrip, type AttachmentImagePreviewItem } from '../../../../../shared/components/feed/AttachmentImagePreviewStrip';
import { AttachmentList } from '../../../../../shared/components/feed/AttachmentList';
import { useNotification } from '../../../../../shared/context/notification';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { ImageViewerDialog } from '../../../../../shared/components/ImageViewerDialog';
import {
  inferImageMimeType,
  useAttachmentImageUrls,
} from '../../../../../shared/hooks/useAttachmentImageUrls';
import {
  downloadCommonFile,
  fetchCommonFileBlob,
} from '../../../../../shared/services/commonContentApi';
import {
  SALES_ORDER_FILE_OWNER_TYPE,
  useSalesOrderAttachments,
  type SalesOrderAttachmentsController,
  type SalesOrderPendingFile,
} from '../hooks/useSalesOrderAttachments';

type Props = {
  attachments: SalesOrderAttachmentsController;
  /** 저장된 수주 id. 신규(미저장)이면 null */
  orderId: number | null;
  /** 'edit'는 파일 추가·삭제 가능, 'view'는 목록과 다운로드만 */
  mode: 'edit' | 'view';
  /** 저장 중 등 일시적으로 조작을 막을 때 */
  busy?: boolean;
};

const IMAGE_PREVIEW_ERROR = '이미지 미리보기를 불러오지 못했습니다.';

const EMPTY_PENDING: SalesOrderPendingFile[] = [];

const messageOf =(cause: unknown, fallback: string) =>
  cause instanceof Error && cause.message ? cause.message : fallback;

/** 저장 전(대기·실패) 브라우저 File의 이미지 미리보기 주소. 목록에서 빠지거나 언마운트되면 해제한다. */
function useLocalImagePreviews(items: SalesOrderPendingFile[]): Record<string, string> {
  const [previews, setPreviews] = useState<Record<string, { file: File; url: string }>>({});
  const previewsRef = useRef(previews);
  previewsRef.current = previews;

  useEffect(() => {
    const current = previewsRef.current;
    const next: Record<string, { file: File; url: string }> = {};
    let changed = false;
    items.forEach(({ key, file }) => {
      if (!inferImageMimeType(file.name, file.type)?.startsWith('image/')) return;
      if (current[key]?.file === file) {
        next[key] = current[key];
        return;
      }
      next[key] = { file, url: URL.createObjectURL(file) };
      changed = true;
    });
    Object.keys(current).forEach((key) => {
      if (next[key]?.url === current[key].url) return;
      URL.revokeObjectURL(current[key].url);
      changed = true;
    });
    if (changed) setPreviews(next);
  }, [items]);

  useEffect(
    () => () => {
      Object.values(previewsRef.current).forEach(({ url }) => URL.revokeObjectURL(url));
    },
    [],
  );

  const urls: Record<string, string> = {};
  Object.entries(previews).forEach(([key, { url }]) => {
    urls[key] = url;
  });
  return urls;
}

export function SalesOrderAttachments({ attachments, orderId, mode, busy = false }: Props) {
  const { showError, showSuccess, showWarning } = useNotification();
  const { confirm, dialog } = useCommonConfirmDialog();
  const inputRef = useRef<HTMLInputElement>(null);
  const [actionError, setActionError] = useState('');
  const isEdit = mode === 'edit';
  const disabled = busy || attachments.uploading;
  const { uploaded, pending, failed, loading, error } = attachments;
  const isEmpty = uploaded.length === 0 && pending.length === 0 && failed.length === 0;
  const [viewerImage, setViewerImage] = useState<{ src: string; alt: string } | null>(null);
  const latestOrderId = useRef(orderId);
  latestOrderId.current = orderId;
  const uploadedPreviewUrl = useAttachmentImageUrls(uploaded, (fileId) =>
    fetchCommonFileBlob(SALES_ORDER_FILE_OWNER_TYPE, latestOrderId.current ?? '', fileId),
  );
  const localPreviewUrls = useLocalImagePreviews(isEdit ? [...pending, ...failed] : EMPTY_PENDING);

  const toPendingListItem = (item: SalesOrderPendingFile) => ({
    id: item.key,
    name: item.file.name,
    size: item.file.size,
    mimeType: inferImageMimeType(item.file.name, item.file.type),
  });
  // 이미지는 파일 목록 위 미리보기 영역에 모은다(저장된 이미지 + 저장 대기·업로드 실패 이미지 순서).
  const previewImages: AttachmentImagePreviewItem[] = [
    ...uploaded
      .filter((item) => item.mimeType?.startsWith('image/'))
      .map((item) => ({
        id: item.id,
        name: item.name,
        previewUrl: uploadedPreviewUrl(item.id),
        previewError: uploadedPreviewUrl.hasFailed(item.id) ? IMAGE_PREVIEW_ERROR : undefined,
      })),
    ...(isEdit ? [...pending, ...failed] : [])
      .filter((item) => localPreviewUrls[item.key])
      .map((item) => ({ id: item.key, name: item.file.name, previewUrl: localPreviewUrls[item.key] })),
  ];

  const download = (fileId: string) => {
    if (orderId == null) return;
    const file = uploaded.find((item) => item.id === fileId);
    void downloadCommonFile(SALES_ORDER_FILE_OWNER_TYPE, orderId, fileId, file?.name).catch(
      (cause: unknown) => showError(messageOf(cause, '첨부파일을 다운로드하지 못했습니다.')),
    );
  };

  const removeUploaded = async (fileId: string) => {
    const file = uploaded.find((item) => item.id === fileId);
    const ok = await confirm({
      title: '첨부파일 삭제',
      description: `${file?.name ?? '선택한 파일'} 파일을 삭제하시겠습니까? 삭제한 파일은 되돌릴 수 없습니다.`,
      confirmLabel: '삭제',
    });
    if (!ok) return;
    setActionError('');
    try {
      await attachments.removeUploaded(fileId);
    } catch (cause) {
      setActionError(messageOf(cause, '첨부파일을 삭제하지 못했습니다.'));
    }
  };

  const retry = async () => {
    if (orderId == null) return;
    const result = await attachments.retryFailed(orderId);
    if (result.failed > 0) {
      showWarning(`첨부파일 ${result.failed}건 업로드에 실패했습니다.`);
    } else if (result.uploaded > 0) {
      showSuccess('첨부파일을 업로드했습니다.');
    }
  };

  return (
    <Box
      role="group"
      aria-label="첨부파일"
      sx={{
        minWidth: 0,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        p: 2,
        bgcolor: 'background.paper',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Box>
          <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>
            첨부파일
          </Typography>
          <Typography variant="caption" color="text.secondary">
            수주에 필요한 파일(접수방법 근거 자료 등)을 첨부할 수 있습니다.
          </Typography>
        </Box>
        {isEdit ? (
          <>
            <input
              ref={inputRef}
              type="file"
              multiple
              hidden
              data-testid="sales-order-attachment-input"
              onChange={(event) => {
                attachments.addFiles(Array.from(event.target.files ?? []));
                event.target.value = '';
              }}
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<AttachFileOutlinedIcon fontSize="small" />}
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              파일 추가
            </Button>
          </>
        ) : null}
      </Box>

      {error ? (
        <Alert
          severity="error"
          sx={{ mb: 1 }}
          action={
            <Button color="inherit" size="small" onClick={() => void attachments.reload()}>
              다시 불러오기
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}
      {actionError ? (
        <Alert severity="error" sx={{ mb: 1 }} onClose={() => setActionError('')}>
          {actionError}
        </Alert>
      ) : null}

      <Box sx={{ display: 'grid', gap: 1 }}>
        {loading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }} role="status">
            <CircularProgress size={16} />
            <Typography variant="body2" color="text.secondary">
              첨부파일을 불러오는 중입니다.
            </Typography>
          </Box>
        ) : null}
        <AttachmentImagePreviewStrip
          testId="sales-order-attachment-image-previews"
          images={previewImages}
          onOpenImage={setViewerImage}
        />
        <AttachmentList
          testId="sales-order-attachments-uploaded"
          files={uploaded}
          mode={isEdit ? 'edit' : 'view'}
          showActions={!disabled}
          showImagePreview={false}
          onDownload={download}
          onRemove={(id) => void removeUploaded(id)}
        />
        {isEdit ? (
          <>
            <AttachmentList
              testId="sales-order-attachments-pending"
              files={pending.map(toPendingListItem)}
              mode="edit"
              showActions={!disabled}
              showImagePreview={false}
              onRemove={attachments.removePending}
              statusBadge={<Chip size="small" label="저장 대기" sx={{ mx: 1 }} />}
            />
            <AttachmentList
              testId="sales-order-attachments-failed"
              files={failed.map(toPendingListItem)}
              mode="edit"
              showActions={!disabled}
              showImagePreview={false}
              onRemove={attachments.removePending}
              statusBadge={<Chip size="small" color="error" label="업로드 실패" sx={{ mx: 1 }} />}
            />
            {failed.length > 0 ? (
              <Alert
                severity="warning"
                action={
                  <Button color="inherit" size="small" disabled={disabled || orderId == null} onClick={() => void retry()}>
                    재시도
                  </Button>
                }
              >
                {failed.map((item) => `${item.file.name}: ${item.errorMessage ?? '업로드에 실패했습니다.'}`).join(' / ')}
              </Alert>
            ) : null}
          </>
        ) : null}
        {isEmpty && !loading && !error ? (
          <Typography variant="body2" color="text.secondary">
            첨부파일이 없습니다
          </Typography>
        ) : null}
      </Box>
      {dialog}
      <ImageViewerDialog
        open={viewerImage != null}
        src={viewerImage?.src ?? ''}
        alt={viewerImage?.alt || '원본 이미지'}
        onClose={() => setViewerImage(null)}
      />
    </Box>
  );
}

/**
 * 상태 상세 패널처럼 조회만 하는 곳에서 쓰는 목록(다운로드·이미지 미리보기).
 * refreshKey가 바뀌면(첫 렌더 제외) 목록을 다시 조회한다. 재조회 중에도 기존 목록은 유지한다.
 */
export function SalesOrderAttachmentsReadOnly({
  orderId,
  refreshKey,
}: {
  orderId: number;
  refreshKey?: unknown;
}) {
  const attachments = useSalesOrderAttachments(orderId);
  const { reload } = attachments;
  const handledRefreshKey = useRef(refreshKey);
  useEffect(() => {
    if (handledRefreshKey.current === refreshKey) return;
    handledRefreshKey.current = refreshKey;
    void reload();
  }, [refreshKey, reload]);
  return <SalesOrderAttachments attachments={attachments} orderId={orderId} mode="view" />;
}
