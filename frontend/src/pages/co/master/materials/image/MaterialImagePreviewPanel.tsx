import { useRef, useState } from 'react';
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import CloseIcon from '@mui/icons-material/Close';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import { Box, Button, ButtonBase, IconButton, Paper, Typography } from '@mui/material';
import { AppLoadingSpinner } from '../../../../../shared/components/AppLoadingSpinner';
import { useCommonConfirmDialog } from '../../../../../shared/hooks/useCommonConfirmDialog';
import { MATERIAL_IMAGE_COUNT_ERROR, MATERIAL_IMAGE_MAX_COUNT, MATERIAL_IMAGE_TYPES } from './materialImage';
import { MaterialImageZoomDialog } from './MaterialImageZoomDialog';
import type { MaterialImagesState } from './useMaterialImages';

export type MaterialImageTarget = { materialId: number; label: string };

type Props = {
  /** 이미지를 볼 저장된 품목. 없으면 안내만 보여 준다. */
  target: MaterialImageTarget | null;
  /** 선택한 행이 아직 저장되지 않은 신규 행인지. */
  unsavedNew: boolean;
  /** 이미지 추가·삭제 가능 여부(품목 수정 권한). */
  canEdit: boolean;
  /** 페이지가 들고 있는 이미지 상태(배지 장수와 같은 상태를 쓴다). */
  state: MaterialImagesState;
  /** 있으면 머리글에 닫기 버튼을 보여 준다. */
  onClose?: () => void;
};

function Notice({ children }: { children: string }) {
  return <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', px: 2 }}>{children}</Typography>;
}

function PanelBody({ target, unsavedNew, canEdit, state, onClose }: Props) {
  const { images, loading, error, uploading, add, remove, reload } = state;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { confirm, dialog: confirmDialog } = useCommonConfirmDialog();

  const found = images.findIndex((item) => item.meta.imageId === selectedId);
  const index = found >= 0 ? found : 0;
  const current = images[index];
  const full = images.length >= MATERIAL_IMAGE_MAX_COUNT;

  const select = (next: number) => {
    if (images.length === 0) return;
    setSelectedId(images[(next + images.length) % images.length].meta.imageId);
  };

  const onFile = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = '';
    if (!file) return;
    const id = await add(file);
    if (id !== null) setSelectedId(id);
  };

  const onDelete = async () => {
    if (!current) return;
    const ok = await confirm({
      title: '이미지 삭제',
      description: `"${current.meta.fileName}" 이미지를 삭제하시겠습니까?`,
      confirmLabel: '삭제',
    });
    if (!ok) return;
    // 지운 자리에는 다음(없으면 이전) 이미지를 보여 준다.
    setSelectedId((images[index + 1] ?? images[index - 1])?.meta.imageId ?? null);
    await remove(current.meta.imageId);
  };

  let body;
  if (unsavedNew) body = <Notice>저장 후 이미지를 등록할 수 있습니다.</Notice>;
  else if (!target) body = <Notice>품목을 선택하면 이미지가 보입니다.</Notice>;
  else if (error) {
    body = <Box sx={{ textAlign: 'center' }}>
      <Notice>{error}</Notice>
      <Button size="small" onClick={reload} sx={{ mt: 1 }}>다시 시도</Button>
    </Box>;
  } else if (loading && (!current || !current.url)) {
    body = <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }} role="status">
      <AppLoadingSpinner size={18} /><Typography variant="body2">이미지를 불러오는 중입니다.</Typography>
    </Box>;
  } else if (!current) {
    body = <Box sx={{ textAlign: 'center' }}>
      <Notice>등록된 이미지가 없습니다.</Notice>
      {canEdit ? <Notice>아래 “이미지 추가” 버튼으로 등록할 수 있습니다.</Notice> : null}
    </Box>;
  } else {
    body = <>
      <ButtonBase aria-label="이미지 확대 보기" onClick={() => setZoomOpen(true)}
        sx={{ width: '100%', height: '100%', cursor: 'zoom-in' }}>
        <Box component="img" src={current.url} alt={current.meta.fileName} draggable={false}
          sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }} />
      </ButtonBase>
      {images.length > 1 ? <>
        <IconButton size="small" aria-label="이전 이미지" onClick={() => select(index - 1)}
          sx={{ position: 'absolute', left: 4, top: '50%', transform: 'translateY(-50%)', bgcolor: 'background.paper', opacity: 0.9 }}>
          <ChevronLeftIcon fontSize="small" />
        </IconButton>
        <IconButton size="small" aria-label="다음 이미지" onClick={() => select(index + 1)}
          sx={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', bgcolor: 'background.paper', opacity: 0.9 }}>
          <ChevronRightIcon fontSize="small" />
        </IconButton>
      </> : null}
      <Typography variant="caption" aria-live="polite"
        sx={{ position: 'absolute', right: 8, bottom: 4, px: 0.75, borderRadius: 1, bgcolor: 'background.paper', opacity: 0.9 }}>
        {index + 1}/{images.length}
      </Typography>
    </>;
  }

  const showActions = Boolean(target) && !unsavedNew && canEdit;
  // 보여 줄 이미지가 없으면 패널을 내용 높이로 줄여 빈 공간을 만들지 않는다.
  const compact = !current && !(loading && target && !unsavedNew && !error);
  return (
    <Paper variant="outlined" role="region" aria-label="품목 이미지 미리보기"
      sx={{ display: 'flex', flexDirection: 'column', width: '100%', minWidth: 0, minHeight: 0, height: compact ? 'auto' : '100%', overflow: 'hidden' }}>
      <Box sx={{ p: 1.5, pb: 1, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            이미지{target ? ` (${images.length}/${MATERIAL_IMAGE_MAX_COUNT})` : ''}
          </Typography>
          {target ? <Typography variant="caption" color="text.secondary" noWrap component="div">{target.label}</Typography> : null}
        </Box>
        {onClose ? (
          <IconButton size="small" aria-label="미리보기 닫기" onClick={onClose} sx={{ mt: -0.25 }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        ) : null}
      </Box>
      <Box sx={{ position: 'relative', flex: compact ? 'none' : 1, minHeight: compact ? 120 : 200, py: compact ? 2 : 0, mx: 1.5, borderRadius: 1, bgcolor: 'background.default',
        display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {body}
      </Box>
      {images.length > 1 && !error ? (
        <Box sx={{ display: 'flex', gap: 0.75, px: 1.5, pt: 1, overflowX: 'auto' }}>
          {images.map((item, position) => (
            <ButtonBase key={item.meta.imageId} aria-label={`${position + 1}번째 이미지 보기`}
              aria-current={position === index ? 'true' : undefined} onClick={() => select(position)}
              sx={{ flex: '0 0 auto', width: 56, height: 56, borderRadius: 1, overflow: 'hidden', border: 2,
                borderColor: position === index ? 'primary.main' : 'divider' }}>
              {item.url ? <Box component="img" src={item.url} alt="" draggable={false}
                sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : null}
            </ButtonBase>
          ))}
        </Box>
      ) : null}
      <Box sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
        {showActions ? (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <input ref={fileInput} type="file" hidden accept={MATERIAL_IMAGE_TYPES.join(',')} aria-label="이미지 파일 선택"
              onChange={(event) => void onFile(event.target.files?.[0])} />
            <Button variant="outlined" size="small" startIcon={<AddPhotoAlternateOutlinedIcon />}
              disabled={uploading || loading || full || Boolean(error)} onClick={() => fileInput.current?.click()}>
              이미지 추가
            </Button>
            <Button variant="outlined" size="small" color="error" startIcon={<DeleteOutlineIcon />}
              disabled={uploading || loading || !current} onClick={() => void onDelete()}>
              삭제
            </Button>
          </Box>
        ) : null}
        {showActions && full ? <Typography variant="caption" color="text.secondary">{MATERIAL_IMAGE_COUNT_ERROR}</Typography> : null}
        {target && !canEdit ? <Typography variant="caption" color="text.secondary">이미지를 등록·삭제할 권한이 없어 조회만 할 수 있습니다.</Typography> : null}
      </Box>
      <MaterialImageZoomDialog open={zoomOpen} images={images} index={index}
        onIndexChange={select} onClose={() => setZoomOpen(false)} />
      {confirmDialog}
    </Paper>
  );
}

export function MaterialImagePreviewPanel(props: Props) {
  return <PanelBody key={props.target?.materialId ?? (props.unsavedNew ? 'new' : 'none')} {...props} />;
}
