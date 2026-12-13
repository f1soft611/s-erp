import { useCallback, useEffect, useRef, useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { Alert, Box, Button, TextField } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { PickerDateRangeFields } from '../../../../../shared/components/PickerDateRangeFields';
import { usePickerDateRange } from '../../../../../shared/hooks/usePickerDateRange';
import { F1Grid, type F1GridColumn, type F1GridRef } from '../../../../../shared/components/f1-grid';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import { searchSalesOrderCandidates } from '../services/productionOrder.service';
import type { ProductionSalesOrderCandidate } from '../types/productionOrder.types';

const DECIMAL_COLUMNS = getDecimalColumnContract('pr.productionOrder');

type RowId = string | number;

/**
 * 수주 상세(라인) 단위 후보를 조회한다. 발주등록 확정 불러오기처럼 여러 수주의 품목별 라인을
 * 펼쳐 놓고 개별로 다중 선택·누적할 수 있다(출하계획처럼 수주 1건에 고정하지 않는다).
 */
export function SalesOrderReferencePicker({ open, onClose, onSelect }: {
  open: boolean;
  onClose: () => void;
  onSelect: (candidates: ProductionSalesOrderCandidate[]) => void;
}) {
  const gridRef = useRef<F1GridRef<ProductionSalesOrderCandidate>>(null);
  const request = useRef(0);
  const [keyword, setKeyword] = useState('');
  const { fromDt, toDt, setFromDt, setToDt, ready: rangeReady } = usePickerDateRange(open);
  const [rows, setRows] = useState<ProductionSalesOrderCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<RowId[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const search = useCallback(async (nextKeyword: string) => {
    if (fromDt && toDt && fromDt > toDt) {
      setError('수주일 시작일은 종료일보다 늦을 수 없습니다.');
      return;
    }
    const token = ++request.current;
    setLoading(true);
    setError('');
    try {
      const result = await searchSalesOrderCandidates({ orderDtFrom: fromDt, orderDtTo: toDt, keyword: nextKeyword });
      if (token === request.current) {
        setRows(result);
        setSelectedIds([]);
      }
    } catch (cause) {
      if (token === request.current) setError(cause instanceof Error ? cause.message : '수주 품목 조회에 실패했습니다.');
    } finally {
      if (token === request.current) setLoading(false);
    }
  }, [fromDt, toDt]);

  useEffect(() => {
    if (open && rangeReady) void search(keyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 열릴 때 현재 검색어로 한 번만 조회한다
  }, [open, rangeReady]);

  useEffect(() => () => {
    request.current += 1;
  }, []);

  const columns: F1GridColumn<ProductionSalesOrderCandidate>[] = [
    { field: 'orderNo', headerName: '수주번호', width: 150, align: 'center', mergeRows: true },
    { field: 'orderDt', headerName: '수주일자', type: 'date', width: 100, align: 'center', mergeRows: true },
    { field: 'customerName', headerName: '거래처', width: 150, mergeRows: true },
    { field: 'materialCode', headerName: '품목코드', width: 110, align: 'center' },
    { field: 'materialName', headerName: '품목명', width: 180 },
    { field: 'materialSpec', headerName: '규격', width: 110 },
    { field: 'groupMaterialName', headerName: '품군', width: 140 },
    { field: 'unit', headerName: '단위', width: 64, align: 'center' },
    { field: 'orderQty', headerName: '수주수량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'orderQty'), width: 100, align: 'right' },
    { field: 'producedQty', headerName: '기생산지시', ...decimalColumnOptions(DECIMAL_COLUMNS, 'producedQty'), width: 100, align: 'right' },
    { field: 'remainQty', headerName: '생산지시잔량', ...decimalColumnOptions(DECIMAL_COLUMNS, 'remainQty'), width: 110, align: 'right' },
    { field: 'deliveryDt', headerName: '납기일', type: 'date', width: 104, align: 'center' },
  ];

  const confirmSelection = () => {
    const selected = gridRef.current?.getSelectedRows() ?? [];
    if (selected.length === 0) return;
    onSelect(selected);
  };

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title="수주 참조 품목 선택"
      size="lg"
      fullScreenOnMobile
      bodyMode="fill"
      paperHeight="min(900px, 85vh)"
      actions={(
        <>
          <Button onClick={onClose}>닫기</Button>
          <Button variant="contained" disabled={selectedIds.length === 0} onClick={confirmSelection}>
            {selectedIds.length > 0 ? `선택 불러오기 (${selectedIds.length})` : '선택 불러오기'}
          </Button>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, gap: 1.5 }}>
        <Box
          component="form"
          aria-label="수주 참조 품목 검색"
          onSubmit={(event) => {
            event.preventDefault();
            void search(keyword);
          }}
          sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, minWidth: 0, flexShrink: 0 }}
        >
          <PickerDateRangeFields label="수주일" fromDt={fromDt} toDt={toDt} onFromChange={setFromDt} onToChange={setToDt} />
          <TextField
            size="small"
            margin="none"
            label="수주번호·거래처·품목코드·품목명 검색"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            sx={{ flex: '1 1 200px', minWidth: 0, '& .MuiOutlinedInput-root': { height: 40 } }}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            startIcon={<SearchIcon />}
            sx={{ flexShrink: 0, minWidth: 88, height: 40, minHeight: 40 }}
          >
            검색
          </Button>
        </Box>
        <Alert severity="info" sx={{ py: 0 }}>
          수주 품목별로 줄이 나뉘어 있습니다. 같은 수주라도 품목을 따로 체크해 담을 수 있습니다. 생산지시 잔량이 0인 라인은 보이지 않습니다.
        </Alert>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box sx={{ flex: 1, minWidth: 0, minHeight: 240, overflow: 'hidden' }}>
          <F1Grid
            ref={gridRef}
            ariaLabel="수주 참조 품목 목록"
            storageKey="pr-production-order-sales-order-picker-grid-v1"
            rows={rows}
            columns={columns}
            rowKey="salesOrderDetailId"
            loading={loading}
            showCheckbox
            multiSelect
            onSelectionChange={setSelectedIds}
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
