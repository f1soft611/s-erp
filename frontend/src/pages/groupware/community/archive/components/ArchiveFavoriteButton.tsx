import StarBorderOutlined from '@mui/icons-material/StarBorderOutlined';
import StarOutlined from '@mui/icons-material/StarOutlined';
import { IconButton, Tooltip } from '@mui/material';

type Props = { favorite: boolean; fileName: string; onToggle: () => void };

/** 파일 즐겨찾기 토글 버튼(자세히/아이콘 보기 공용). */
export function ArchiveFavoriteButton({ favorite, fileName, onToggle }: Props) {
  const label = favorite ? '즐겨찾기 해제' : '즐겨찾기 추가';
  return (
    <Tooltip title={label}>
      <IconButton
        type="button"
        size="small"
        aria-label={`${label}: ${fileName}`}
        aria-pressed={favorite}
        onClick={onToggle}
        sx={{ color: favorite ? 'warning.main' : undefined }}
      >
        {favorite ? <StarOutlined fontSize="small" /> : <StarBorderOutlined fontSize="small" />}
      </IconButton>
    </Tooltip>
  );
}
