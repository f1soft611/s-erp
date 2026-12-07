import { useMemo, useRef, useState } from 'react';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import {
  Alert, Box, Button, CircularProgress, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import { CommonDialog } from '../../../../../../shared/components/CommonDialog';
import type { StockOpeningRow } from '../data/stockOpeningColumns';
import { importRowToRow, validateStockOpeningImport } from '../services/stockOpening.service';
import { parseStockOpeningWorkbook, validateStockOpeningImportRows } from '../services/stockOpeningExcel.service';
import type {
  StockOpeningImportRequestRow,
  StockOpeningImportRow,
  StockOpeningImportValidationRow,
} from '../types/stockOpening.types';

type Props = {
  open: boolean;
  onClose: () => void;
  /** 서버 검증을 통과한 행을 신규 그리드 행으로 넘긴다. */
  onStage: (rows: StockOpeningRow[]) => void;
};

const editableColumns = [
  ['warehouseCode', '창고코드'],
  ['locationCode', 'Location코드'],
  ['materialCode', '품목코드'],
  ['openingQty', '수량'],
  ['manufactureDt', '제조일'],
  ['remark', '비고'],
] as const;

function requestRows(rows: StockOpeningImportRow[]): StockOpeningImportRequestRow[] {
  return rows.map(({ errors: _errors, ...row }) => row);
}

export function StockOpeningImportDialog({ open, onClose, onStage }: Props) {
  if (!open) return null;
  return <OpenStockOpeningImportDialog onClose={onClose} onStage={onStage} />;
}

function OpenStockOpeningImportDialog({ onClose, onStage }: Omit<Props, 'open'>) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<StockOpeningImportRow[]>([]);
  const [serverRows, setServerRows] = useState<StockOpeningImportValidationRow[] | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState('');
  const localErrorCount = useMemo(() => rows.reduce((count, row) => count + row.errors.length, 0), [rows]);
  const serverErrorCount = useMemo(() => serverRows?.reduce((count, row) => count + row.errors.length, 0) ?? 0, [serverRows]);
  const canStage = Boolean(rows.length && serverRows && serverRows.length === rows.length
    && serverErrorCount === 0 && localErrorCount === 0);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setLoadingFile(true);
    setRows([]);
    setServerRows(null);
    setError('');
    try {
      setRows(await parseStockOpeningWorkbook(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '엑셀 파일을 읽지 못했습니다.');
    } finally {
      setLoadingFile(false);
    }
  };

  const changeCell = (sourceRowNumber: number, field: (typeof editableColumns)[number][0], value: string) => {
    setRows((current) => validateStockOpeningImportRows(current.map((row) => (
      row.sourceRowNumber === sourceRowNumber ? { ...row, [field]: value } : row
    ))));
    setServerRows(null);
    setError('');
  };

  const verify = async () => {
    if (!rows.length) return;
    if (localErrorCount) {
      setError('표시된 셀 오류를 수정한 뒤 다시 검증해 주세요.');
      return;
    }
    setValidating(true);
    setServerRows(null);
    setError('');
    try {
      setServerRows(await validateStockOpeningImport(requestRows(rows)));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '엑셀 기초재고 검증에 실패했습니다.');
    } finally {
      setValidating(false);
    }
  };

  const stage = () => {
    if (!canStage || !serverRows) return;
    onStage(rows.map((row, index) => importRowToRow(requestRows([row])[0], serverRows[index])));
  };

  const serverErrorsFor = (sourceRowNumber: number) =>
    serverRows?.find((row) => row.sourceRowNumber === sourceRowNumber)?.errors ?? [];

  return (
    <CommonDialog
      open
      onClose={onClose}
      title="엑셀 기초재고 업로드"
      description="파일을 선택해 미리보기와 서버 검증을 진행합니다. 오류가 없는 행만 그리드에 추가할 수 있습니다."
      size="lg"
      fullScreenOnMobile
      actions={(
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <Button onClick={onClose} disabled={validating}>취소</Button>
          <Button
            variant="outlined"
            onClick={() => void verify()}
            disabled={!rows.length || Boolean(localErrorCount) || loadingFile || validating}
          >
            {validating ? <CircularProgress size={18} /> : '검증'}
          </Button>
          <Button variant="contained" onClick={stage} disabled={!canStage}>그리드에 추가</Button>
        </Stack>
      )}
    >
      <Stack spacing={1.5} sx={{ minWidth: 0 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
          <Button
            variant="outlined"
            startIcon={<UploadFileOutlined />}
            onClick={() => fileInput.current?.click()}
            disabled={loadingFile || validating}
          >
            .xlsx 파일 선택
          </Button>
          <input
            ref={fileInput}
            hidden
            type="file"
            accept=".xlsx"
            aria-label="엑셀 파일 선택"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          {loadingFile ? <CircularProgress size={20} aria-label="엑셀 파일 읽는 중" /> : null}
          <Typography variant="caption" color="text.secondary">
            최대 10 MiB, 1,000행 · 코드 셀은 텍스트로 유지해 주세요.
          </Typography>
        </Stack>
        {error ? <Alert severity="error">{error}</Alert> : null}
        {rows.length > 0 ? (
          <Alert severity={localErrorCount || serverErrorCount ? 'warning' : 'info'}>
            {rows.length}행 · 입력 오류 {localErrorCount + serverErrorCount}건
            {serverRows && !serverErrorCount && !localErrorCount ? ' · 검증 완료' : ''}
          </Alert>
        ) : null}
        {rows.length > 0 ? (
          <TableContainer sx={{ maxHeight: { xs: '55vh', sm: 520 }, border: 1, borderColor: 'divider' }}>
            <Table size="small" stickyHeader sx={{ minWidth: 960 }}>
              <TableHead>
                <TableRow>
                  <TableCell>원본 행</TableCell>
                  <TableCell>검증 결과</TableCell>
                  {editableColumns.map(([, label]) => <TableCell key={label}>{label}</TableCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const errors = [...row.errors, ...serverErrorsFor(row.sourceRowNumber)];
                  return (
                    <TableRow key={row.sourceRowNumber} hover>
                      <TableCell>{row.sourceRowNumber}</TableCell>
                      <TableCell sx={{ minWidth: 240, maxWidth: 320, whiteSpace: 'normal', verticalAlign: 'top' }}>
                        {errors.length
                          ? <Typography color="error.main" variant="caption" sx={{ fontWeight: 600 }}>{errors.join(' ')}</Typography>
                          : <Typography color="success.main" variant="caption">{serverRows ? '정상' : '검증 대기'}</Typography>}
                      </TableCell>
                      {editableColumns.map(([field, label]) => (
                        <TableCell key={field} sx={{ minWidth: 120 }}>
                          <TextField
                            size="small"
                            value={row[field]}
                            aria-label={`${row.sourceRowNumber}행 ${label}`}
                            onChange={(event) => changeCell(row.sourceRowNumber, field, event.target.value)}
                            error={errors.length > 0}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        ) : null}
        {rows.length === 0 && !loadingFile && !error ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            .xlsx 파일을 선택하면 등록할 기초재고 행을 미리 볼 수 있습니다.
          </Box>
        ) : null}
      </Stack>
    </CommonDialog>
  );
}
