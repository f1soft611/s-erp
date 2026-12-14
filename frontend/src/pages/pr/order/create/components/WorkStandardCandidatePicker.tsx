import { useCallback, useEffect, useRef, useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { Alert, Box, Button, TextField } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { F1Grid, type F1GridColumn, type F1GridRef } from '../../../../../shared/components/f1-grid';
import { searchWorkStandardCandidates } from '../services/productionOrder.service';
import type { ProductionWorkStandardCandidate } from '../types/productionOrder.types';

type RowId = string | number;

/**
 * 직접 선택(품목 직접추가) 후보. `MaterialSelectDialog`(품목 전체 목록) 대신 최신 작업표준서가 있는
 * 품목(품규/단일품목)만 보여준다 — 작업표준서가 없으면 소요량을 계산할 수 없어 후보에서 뺀다.
 */
export function WorkStandardCandidatePicker({ open, onClose, onSelect }: {
  open: boolean;
  onClose: () => void;
  onSelect: (candidates: ProductionWorkStandardCandidate[]) => void;
}) {
  const gridRef = useRef<F1GridRef<ProductionWorkStandardCandidate>>(null);
  const request = useRef(0);
  const [keyword, setKeyword] = useState('');
  const [rows, setRows] = useState<ProductionWorkStandardCandidate[]>([]);
  const [selectedIds, setSelectedIds] = useState<RowId[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const search = useCallback(async (nextKeyword: string) => {
    const token = ++request.current;
    setLoading(true);
    setError('');
    try {
      const result = await searchWorkStandardCandidates(nextKeyword);
      if (token === request.current) {
        setRows(result);
        setSelectedIds([]);
      }
    } catch (cause) {
      if (token === request.current) setError(cause instanceof Error ? cause.message : '작업표준서 품목 조회에 실패했습니다.');
    } finally {
      if (token === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void search(keyword);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 열릴 때 현재 검색어로 한 번만 조회한다
  }, [open]);

  useEffect(() => () => {
    request.current += 1;
  }, []);

  const columns: F1GridColumn<ProductionWorkStandardCandidate>[] = [
    { field: 'materialCode', headerName: '품목코드', width: 110, align: 'center' },
    { field: 'materialName', headerName: '품목명', width: 200 },
    { field: 'materialSpec', headerName: '규격', width: 140 },
    { field: 'unit', headerName: '단위', width: 64, align: 'center' },
    { field: 'groupMaterialCode', headerName: '품군코드', width: 110, align: 'center' },
    { field: 'groupMaterialName', headerName: '품군', width: 160 },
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
      title="작업표준서 품목 선택"
      size="lg"
      fullScreenOnMobile
      bodyMode="fill"
      paperHeight="min(800px, 85vh)"
      actions={(
        <>
          <Button onClick={onClose}>닫기</Button>
          <Button variant="contained" disabled={selectedIds.length === 0} onClick={confirmSelection}>
            {selectedIds.length > 0 ? `선택 담기 (${selectedIds.length})` : '선택 담기'}
          </Button>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, gap: 1.5 }}>
        <Box
          component="form"
          aria-label="작업표준서 품목 검색"
          onSubmit={(event) => {
            event.preventDefault();
            void search(keyword);
          }}
          sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, minWidth: 0, flexShrink: 0 }}
        >
          <TextField
            size="small"
            margin="none"
            label="품번·품목명·규격·품군 검색"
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
          최신 작업표준서가 있는 품목만 보입니다. 작업표준서가 없는 품목은 소요량을 계산할 수 없어 담을 수 없습니다.
        </Alert>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box sx={{ flex: 1, minWidth: 0, minHeight: 240, overflow: 'hidden' }}>
          <F1Grid
            ref={gridRef}
            ariaLabel="작업표준서 품목 목록"
            storageKey="pr-production-order-work-standard-picker-grid-v1"
            rows={rows}
            columns={columns}
            rowKey="workStandardId"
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
