import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Chip, Typography } from '@mui/material';
import type { WorkStandardProcessRow } from '../../types/workStandard.types';

type Props = {
  rows: WorkStandardProcessRow[];
};

const CARD_WIDTH = 144;
const CARD_HEIGHT = 128;
const CLAMP_ONE_LINE = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

/** 상세 패널용 공정절차 흐름. 공정을 순서대로 같은 크기의 단계 카드와 화살표로 보여 준다. */
export function WorkStandardProcessFlow({ rows }: Props) {
  if (rows.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        등록된 공정절차가 없습니다.
      </Typography>
    );
  }
  return (
    <Box
      component="ol"
      aria-label="공정절차"
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 1, listStyle: 'none', m: 0, p: 0 }}
    >
      {rows.map((row, index) => {
        const workplaceAndProcess = [row.processGroup, row.processName].filter(Boolean).join('/') || '-';
        return (
          <Box component="li" key={row.rowId} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box
              data-testid="process-flow-card"
              sx={{
                position: 'relative',
                width: CARD_WIDTH,
                height: CARD_HEIGHT,
                p: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.5,
                textAlign: 'center',
                overflow: 'hidden',
                boxSizing: 'border-box',
                border: '1px solid',
                borderColor: row.important ? 'primary.main' : 'divider',
                borderTop: '4px solid',
                borderTopColor: row.important ? 'primary.main' : 'primary.main',
                borderRadius: 1,
                bgcolor: 'background.paper',
                boxShadow: 1,
              }}
            >
              {row.important ? (
                <Chip
                  size="small"
                  color="primary"
                  icon={<StarRoundedIcon />}
                  label="중요"
                  data-testid="process-flow-important"
                  sx={{
                    position: 'absolute',
                    top: 8,
                    right: 4,
                    height: 16,
                    fontSize: 10,
                    '& .MuiChip-label': { px: 0.5 },
                    '& .MuiChip-icon': { fontSize: 11, ml: 0.5, mr: -0.25 },
                  }}
                />
              ) : null}
              {row.processImage ? (
                <Box
                  component="img"
                  src={row.processImage}
                  alt={`${row.processName} 공정 사진`}
                  sx={{ width: 52, height: 52, objectFit: 'contain', flexShrink: 0, borderRadius: 1, bgcolor: 'action.hover' }}
                />
              ) : (
                <Box
                  aria-hidden="true"
                  data-testid="process-flow-number"
                  sx={{
                    width: 32,
                    height: 32,
                    my: '10px',
                    flexShrink: 0,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: 'action.hover',
                    color: 'text.secondary',
                    border: '1px solid',
                    borderColor: 'divider',
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  {index + 1}
                </Box>
              )}
              <Typography
                variant="body2"
                title={workplaceAndProcess}
                sx={{ fontWeight: 700, width: '100%', ...CLAMP_ONE_LINE }}
              >
                {workplaceAndProcess}
              </Typography>
              <Typography
                data-testid="process-flow-inputs"
                variant="caption"
                component="div"
                title={row.inputMaterials ? `투입원료 ${row.inputMaterials}` : undefined}
                sx={{ width: '100%', mt: 'auto', pt: 0.5, borderTop: '1px dashed', borderColor: 'divider', ...CLAMP_ONE_LINE }}
              >
                {`투입 ${row.inputMaterials || '-'}`}
              </Typography>
            </Box>
            {index < rows.length - 1 ? (
              <ArrowForwardIcon data-testid="process-flow-arrow" color="primary" fontSize="small" aria-hidden="true" />
            ) : null}
          </Box>
        );
      })}
    </Box>
  );
}
