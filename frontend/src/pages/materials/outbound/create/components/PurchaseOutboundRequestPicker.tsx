import { useCallback, useEffect, useRef, useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { Box, Button, TextField, Alert } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { PickerDateRangeFields } from '../../../../../shared/components/PickerDateRangeFields';
import { usePickerDateRange } from '../../../../../shared/hooks/usePickerDateRange';
import { F1Grid, type F1GridColumn, type F1GridRef } from '../../../../../shared/components/f1-grid';
import { searchOutboundCandidates } from '../services/purchaseOutbound.service';
import type { PurchaseOutboundCandidate } from '../types/purchaseOutbound.types';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.outbound');

const SEARCH_CONTROL_HEIGHT = 40;

const COLUMNS: F1GridColumn<PurchaseOutboundCandidate>[] = [
  { field: 'requestNo', headerName: '의뢰번호', width: 150, align: 'center', pinned: 'left', mergeRows: true },
  { field: 'requestDt', headerName: '의뢰일', type: 'date', width: 100, align: 'center', mergeRows: true },
  { field: 'requesterName', headerName: '요청자', width: 90, align: 'center', mergeRows: true },
  { field: 'lineNo', headerName: '순번', type: 'number', width: 60, align: 'center' },
  { field: 'materialCode', headerName: '품목코드', width: 110, align: 'center' },
  { field: 'materialName', headerName: '품목명', width: 180 },
  { field: 'materialSpec', headerName: '규격', width: 110 },
  { field: 'unit', headerName: '단위', width: 64, align: 'center' },
  { field: 'requestQty', headerName: '의뢰수량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'requestQty'), width: 96, align: 'right' },
  { field: 'outboundQty', headerName: '기출고', ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'), width: 90, align: 'right' },
  { field: 'remainQty', headerName: '잔량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'), width: 90, align: 'right' },
  { field: 'outRequestDt', headerName: '불출요청일', type: 'date', width: 110, align: 'center' },
  { field: 'warehouseName', headerName: '출고창고', width: 110, align: 'center' },
  { field: 'useTypeName', headerName: '사용용도', width: 100, align: 'center' },
  { field: 'requestRemark', headerName: '비고', width: 180 },
];

/** 출고할 의뢰 품목 행을 불러온다. 여러 의뢰의 품목을 함께 선택할 수 있다. */
export function PurchaseOutboundRequestPicker({ open, onClose, onSelect }: {
  open: boolean;
  onClose: () => void;
  onSelect: (candidates: PurchaseOutboundCandidate[]) => void;
}) {
  const gridRef = useRef<F1GridRef<PurchaseOutboundCandidate>>(null);
  const request = useRef(0);
  const [keyword, setKeyword] = useState('');
  const { fromDt, toDt, setFromDt, setToDt, ready: rangeReady } = usePickerDateRange(open);
  const [rows, setRows] = useState<PurchaseOutboundCandidate[]>([]);
  const [selectedCount, setSelectedCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const search = useCallback(async () => {
    if (fromDt && toDt && fromDt > toDt) {
      setError('불출요청일 시작일은 종료일보다 늦을 수 없습니다.');
      return;
    }
    const token = ++request.current;
    setLoading(true);
    setError('');
    try {
      const result = await searchOutboundCandidates({ fromDt, toDt, keyword });
      if (token === request.current) {
        setRows(result);
        setSelectedCount(0);
      }
    } catch (cause) {
      if (token === request.current) setError(cause instanceof Error ? cause.message : '의뢰 품목 조회에 실패했습니다.');
    } finally {
      if (token === request.current) setLoading(false);
    }
  }, [fromDt, keyword, toDt]);

  useEffect(() => {
    if (open && rangeReady) void search();
    // 열릴 때 현재 검색 조건으로 한 번 조회한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rangeReady]);

  useEffect(() => () => {
    request.current += 1;
  }, []);

  const confirmSelection = () => {
    const selected = gridRef.current?.getSelectedRows() ?? [];
    if (selected.length > 0) onSelect(selected);
  };

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title="출고 대상 의뢰 품목 선택"
      size="lg"
      fullScreenOnMobile
      bodyMode="fill"
      paperHeight="min(900px, 85vh)"
      actions={(
        <>
          <Button onClick={onClose}>닫기</Button>
          <Button variant="contained" disabled={selectedCount === 0} onClick={confirmSelection}>
            {selectedCount > 0 ? `선택 불러오기 (${selectedCount})` : '선택 불러오기'}
          </Button>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, gap: 1.5 }}>
        <Box
          component="form"
          aria-label="출고 대상 검색"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
          sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, minWidth: 0, flexShrink: 0 }}
        >
          <PickerDateRangeFields
            label="불출요청일"
            fromDt={fromDt}
            toDt={toDt}
            onFromChange={setFromDt}
            onToChange={setToDt}
          />
          <TextField
            size="small"
            margin="none"
            label="의뢰번호·요청자·품목코드·품목명 검색"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            sx={{ flex: 1, minWidth: 200, '& .MuiOutlinedInput-root': { height: SEARCH_CONTROL_HEIGHT } }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            startIcon={<SearchIcon />}
            sx={{ flexShrink: 0, minWidth: 88, height: SEARCH_CONTROL_HEIGHT, minHeight: SEARCH_CONTROL_HEIGHT }}
          >
            검색
          </Button>
        </Box>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box sx={{ flex: 1, minWidth: 0, minHeight: 240, overflow: 'hidden' }}>
          <F1Grid
            ref={gridRef}
            ariaLabel="출고 대상 의뢰 품목 목록"
            storageKey="materials-purchase-outbound-request-picker-grid-v1"
            rows={rows}
            columns={COLUMNS}
            rowKey="purchaseOutboundRequestDetailId"
            loading={loading}
            showCheckbox
            multiSelect
            onSelectionChange={(ids) => setSelectedCount(ids.length)}
            canExportExcel={false}
            allowAddRowInContextMenu={false}
            allowDeleteRowInContextMenu={false}
            allowDuplicateRowInContextMenu={false}
            height="100%"
          />
        </Box>
      </Box>
    </CommonDialog>
  );
}
