import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Chip, Typography } from '@mui/material';
import type { WorkStandardProcessRow } from '../../types/workStandard.types';

type Props = {
  rows: WorkStandardProcessRow[];
};

function formatRange(label: string, from: number, to: number, unit: string): string | null {
  if (!from && !to) return null;
  return `${label} ${from}~${to}${unit}`;
}

function conditionsOf(row: WorkStandardProcessRow): string[] {
  return [
    formatRange('온도', row.tempFrom, row.tempTo, '℃'),
    formatRange('시간', row.durationFrom, row.durationTo, '분'),
    formatRange('RPM', row.rpmFrom, row.rpmTo, ''),
  ].filter((text): text is string => text !== null);
}

/** 상세 패널용 공정절차 흐름. 공정을 순서대로 단계 카드와 화살표로 보여 준다. */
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
      sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 0.5, listStyle: 'none', m: 0, p: 0 }}
    >
      {rows.map((row, index) => {
        const conditions = conditionsOf(row);
        return (
          <Box component="li" key={row.rowId} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box
              sx={{
                width: 112,
                minHeight: 96,
                p: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 0.5,
                textAlign: 'center',
                border: '1px solid',
                borderColor: row.important ? 'warning.main' : 'divider',
                borderRadius: 1.5,
                bgcolor: 'background.paper',
              }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {index + 1}
              </Box>
              <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                {row.processName || '-'}
              </Typography>
              {row.processGroup ? (
                <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                  {row.processGroup}
                </Typography>
              ) : null}
              {row.important ? (
                <Chip size="small" color="warning" icon={<StarRoundedIcon />} label="중요" />
              ) : null}
              {conditions.map((text) => (
                <Typography key={text} variant="caption" color="text.secondary">
                  {text}
                </Typography>
              ))}
              {row.inputMaterials ? (
                <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                  투입 {row.inputMaterials}
                </Typography>
              ) : null}
            </Box>
            {index < rows.length - 1 ? (
              <ArrowForwardIcon data-testid="process-flow-arrow" color="warning" fontSize="small" aria-hidden="true" />
            ) : null}
          </Box>
        );
      })}
    </Box>
  );
}
