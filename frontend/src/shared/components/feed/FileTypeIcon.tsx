import { Box } from '@mui/material';
import { getAttachmentExtension, getAttachmentIconMeta } from './attachmentIconMeta';

type FileTypeIconProps = {
  fileName: string;
  /** 'large' 는 아이콘 보기 타일용이다. */
  size?: 'small' | 'large';
};

/** 첨부파일을 보여 주는 모든 화면이 함께 쓰는 확장자별 아이콘. */
export function FileTypeIcon({ fileName, size = 'small' }: FileTypeIconProps) {
  const { bg, color, label, icon: Icon } = getAttachmentIconMeta(fileName);
  const large = size === 'large';

  return (
    <Box
      data-testid={`attachment-icon-${getAttachmentExtension(fileName)}`}
      sx={{
        width: large ? 56 : 24,
        height: large ? 56 : 24,
        borderRadius: large ? 2 : 1,
        backgroundColor: bg,
        color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <Icon sx={{ fontSize: large ? 32 : 20 }} aria-label={`${label} 파일 아이콘`} />
    </Box>
  );
}
