import { alpha } from '@mui/material/styles';
import {
  Box,
  Chip,
  FormControlLabel,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import { diffSnapshots, formatDiffValue, type DiffKind } from './changeDiff';
import { describeChangePath } from './changeFieldLabels';

type Props = {
  before: unknown;
  after: unknown;
  /** 서버 `ChangeDoc` 이름. 지정하면 JSON 키 대신 화면 컬럼명으로 보여 준다. */
  docType?: string;
};

const KIND_LABELS: Record<Exclude<DiffKind, 'same'>, string> = { added: '추가', removed: '삭제', changed: '변경' };
const KIND_COLORS: Record<Exclude<DiffKind, 'same'>, 'success' | 'error' | 'warning'> = {
  added: 'success',
  removed: 'error',
  changed: 'warning',
};

function DiffValue({ value, label, valueLabels }: { value: unknown; label: string; valueLabels?: Record<string, string> }) {
  const text = formatDiffValue(value, valueLabels);

  if (typeof value === 'string' && /^data:image\/[^;,]+;base64,/i.test(value)) {
    return (
      <Box
        component="img"
        src={value}
        alt={label}
        sx={{ display: 'block', maxWidth: 160, maxHeight: 120, width: 'auto', height: 'auto', objectFit: 'contain' }}
      />
    );
  }

  return (
    <Tooltip title={text} disableInteractive={text.length === 0}>
      <Box
        component="span"
        tabIndex={0}
        sx={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
        }}
      >
        {text}
      </Box>
    </Tooltip>
  );
}

/** 변경 전/후 JSON 스냅샷을 키 단위로 비교해 보여 준다. 변경 없는 항목은 기본으로 숨긴다. */
export function ChangeDiffView({ before, after, docType }: Props) {
  const [hideSame, setHideSame] = useState(true);
  // ID·시스템 키(hidden)는 사용자가 알 필요가 없어 비교에서 제외하고, 항목 이름은 화면 컬럼명으로 바꾼다.
  const rows = useMemo(() => diffSnapshots(before, after)
    .map((row) => ({ ...row, ...describeChangePath(docType, row.path) }))
    .filter((row) => !row.hidden), [before, after, docType]);
  const visible = hideSame ? rows.filter((row) => row.kind !== 'same') : rows;
  const changedCount = rows.filter((row) => row.kind !== 'same').length;

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography variant="body2" color="text.secondary">
          {`변경된 항목 ${changedCount}개 / 전체 ${rows.length}개`}
        </Typography>
        <FormControlLabel
          control={<Switch size="small" checked={hideSame} onChange={(_event, checked) => setHideSame(checked)} />}
          label="변경 없음 숨기기"
        />
      </Box>
      <TableContainer sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
        <Table size="small" aria-label="변경 내용 비교" sx={{ minWidth: 680, tableLayout: 'fixed' }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ whiteSpace: 'nowrap', width: 64 }}>구분</TableCell>
              <TableCell sx={{ width: '32%' }}>항목</TableCell>
              <TableCell sx={{ width: '26%' }}>변경 전</TableCell>
              <TableCell sx={{ width: '26%' }}>변경 후</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.length ? visible.map((row) => (
              <TableRow
                key={row.path}
                data-kind={row.kind}
                sx={(theme) => (row.kind === 'same' ? {} : {
                  bgcolor: alpha(theme.palette[KIND_COLORS[row.kind]].main, theme.palette.mode === 'dark' ? 0.16 : 0.08),
                })}
              >
                <TableCell>
                  {row.kind === 'same' ? null : (
                    <Chip size="small" variant="outlined" color={KIND_COLORS[row.kind]} label={KIND_LABELS[row.kind]} />
                  )}
                </TableCell>
                <TableCell title={row.path} sx={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{row.label}</TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}><DiffValue value={row.before} label="변경 전 이미지 미리보기" valueLabels={row.valueLabels} /></TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}><DiffValue value={row.after} label="변경 후 이미지 미리보기" valueLabels={row.valueLabels} /></TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={4} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                  변경된 항목이 없습니다.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
