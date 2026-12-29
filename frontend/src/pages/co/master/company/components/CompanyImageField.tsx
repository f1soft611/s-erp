import { Box, Button, Typography } from '@mui/material';

type CompanyImageFieldProps = {
  label: '로고' | '직인';
  image: string;
  disabled: boolean;
  onSelect: (file?: File) => void;
  onRemove: () => void;
};

export function CompanyImageField({ label, image, disabled, onSelect, onRemove }: CompanyImageFieldProps) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2.5, flexWrap: 'wrap' }}>
      <Box sx={{ width: label === '로고' ? 200 : 100, height: 100, border: '1px dashed', borderColor: 'divider',
        borderRadius: 1, display: 'grid', placeItems: 'center', overflow: 'hidden', bgcolor: 'background.default' }}>
        {image ? <Box component="img" src={image} alt={`회사 ${label} 미리보기`}
          sx={{ maxWidth: '100%', maxHeight: '100%', minHeight: 0, objectFit: 'contain' }} /> :
          <Typography variant="caption" color="text.secondary">{label} 없음</Typography>}
      </Box>
      <Box>
        <Button component="label" variant="outlined" disabled={disabled}>
          {label} 선택<input aria-label={`회사 ${label} 파일`} type="file" accept="image/png,image/jpeg" hidden
            disabled={disabled}
            onChange={(event) => { onSelect(event.target.files?.[0]); event.target.value = ''; }} />
        </Button>
        {image && <Button color="error" aria-label={`${label} 삭제`} disabled={disabled} onClick={onRemove}>삭제</Button>}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>PNG, JPEG · 최대 512KB</Typography>
      </Box>
    </Box>
  );
}
