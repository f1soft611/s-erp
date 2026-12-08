import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { F1Grid, type F1GridColumn } from '../../../../../shared/components/f1-grid';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import { fetchOutboundStockLots } from '../services/purchaseOutbound.service';
import type { PurchaseOutboundStockLot } from '../types/purchaseOutbound.types';

const DECIMAL_COLUMNS = getDecimalColumnContract('materials.outbound');

type LotPickerRow = PurchaseOutboundStockLot & { pickKey: string };

const COLUMNS: F1GridColumn<LotPickerRow>[] = [
  { field: 'lotNo', headerName: 'LOT번호', width: 150, editable: false, search: { hidden: true } },
  { field: 'locationCode', headerName: 'Location', width: 110, align: 'center', editable: false, search: { hidden: true } },
  {
    field: 'stockQty',
    headerName: '현재고',
    ...decimalColumnOptions(DECIMAL_COLUMNS, 'outboundQty'),
    width: 100,
    align: 'right',
    editable: false,
    search: { hidden: true },
  },
  { field: 'expireDt', headerName: '소비기한', type: 'date', width: 110, align: 'center', editable: false, search: { hidden: true } },
  { field: 'manufactureDt', headerName: '제조일', type: 'date', width: 110, align: 'center', editable: false, search: { hidden: true } },
  { field: 'receiptDt', headerName: '입고일', type: 'date', width: 110, align: 'center', editable: false, search: { hidden: true } },
];

type Props = {
  open: boolean;
  onClose: () => void;
  materialId: number | null;
  materialLabel: string;
  warehouseId: number | null;
  warehouseName: string;
  /** 지정하면 이 Location의 LOT만 보여 준다(WMS를 쓰고 Location을 먼저 고른 행). */
  locationCode?: string;
  /** 수정 중인 출고. 이 출고의 기존 수량을 현재고에 되돌려 계산한다. */
  excludeOutboundId?: number | null;
  /** 현재 선택된 LOT. 선택한 상태로 연다. */
  value?: number | null;
  onSelect: (lot: PurchaseOutboundStockLot) => void;
};

function message(cause: unknown): string {
  return cause instanceof Error && cause.message ? cause.message : 'LOT 목록을 조회하지 못했습니다.';
}

/**
 * 출고 LOT 선택 도움창. 품목·창고(·Location)에 재고가 있는 LOT를 FEFO 순(소비기한이 빠른 순)으로 보여 준다.
 * [선택]·행 더블클릭·Enter로 고르면 `onSelect`를 호출하고 닫는다. 닫으면 값을 바꾸지 않는다.
 */
export function PurchaseOutboundLotPicker({
  open,
  onClose,
  materialId,
  materialLabel,
  warehouseId,
  warehouseName,
  locationCode = '',
  excludeOutboundId = null,
  value = null,
  onSelect,
}: Props) {
  const doneRef = useRef(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [rows, setRows] = useState<LotPickerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const valid = materialId != null && warehouseId != null && warehouseId > 0;
  // 열 때마다 결과·선택을 되돌리고, 조회가 필요하면 로딩 상태로 시작한다(렌더 중 상태 정리 패턴).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setRows([]);
      setError('');
      setSelectedKey(null);
      setLoading(valid);
    }
  }
  useEffect(() => {
    doneRef.current = false;
  }, [open]);

  useEffect(() => {
    if (!open || !valid) return undefined;
    const controller = new AbortController();
    let cancelled = false;
    void fetchOutboundStockLots({
      materialId: materialId as number,
      warehouseId: warehouseId as number,
      locationCode,
      excludeOutboundId,
    }, controller.signal)
      .then((loaded) => {
        if (cancelled) return;
        setRows(loaded.map((lot) => ({ ...lot, pickKey: `${lot.lotId}|${lot.locationCode}` })));
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(message(cause));
        setLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [open, valid, materialId, warehouseId, locationCode, excludeOutboundId]);

  const selectedRow = useMemo(
    () => (selectedKey == null ? undefined : rows.find((row) => row.pickKey === selectedKey)),
    [rows, selectedKey],
  );
  const initialSelection = useMemo(() => {
    const current = rows.find((row) => row.lotId === value && (!locationCode || row.locationCode === locationCode));
    return current ? [current.pickKey] : undefined;
  }, [locationCode, rows, value]);

  const pick = (row: LotPickerRow | undefined) => {
    // 선택은 한 번만 처리한다(부모가 선택에 반응해 다시 그려져도 같은 이벤트가 반복 호출되지 않게 한다).
    if (!row || doneRef.current) return;
    doneRef.current = true;
    const { pickKey: _pickKey, ...lot } = row;
    onSelect(lot);
    onClose();
  };

  const rowOfEvent = (event: MouseEvent<HTMLElement>): LotPickerRow | undefined => {
    const target = event.target as HTMLElement;
    const id = target.closest('[data-f1-grid-row-id]')?.getAttribute('data-f1-grid-row-id');
    return id == null ? undefined : rows.find((row) => row.pickKey === id);
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || !selectedRow) return;
    event.preventDefault();
    pick(selectedRow);
  };

  const empty = valid && !loading && !error && rows.length === 0;
  const hint = !valid
    ? ''
    : empty
      ? '이 창고에 출고할 수 있는 재고 LOT가 없습니다.'
      : '소비기한이 빠른 LOT가 위에 표시됩니다(FEFO). 행을 더블클릭하거나 선택한 뒤 Enter를 누르면 적용됩니다.';
  const readOnlyField = { htmlInput: { readOnly: true }, inputLabel: { shrink: true } };

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title="출고 LOT 선택"
      closeButtonLabel="LOT 선택 창 닫기"
      description="출고할 재고 LOT를 고르세요. 선택하면 LOT의 Location도 함께 채워집니다."
      size="md"
      fullScreenOnMobile
      actions={(
        <>
          <Button onClick={onClose}>닫기</Button>
          <Button variant="contained" disabled={!selectedRow} onClick={() => pick(selectedRow)}>선택</Button>
        </>
      )}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, height: { xs: 'auto', md: 460 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
            gap: 1,
            pt: 0.5,
          }}
        >
          <TextField size="small" margin="none" label="품목" value={materialLabel} slotProps={readOnlyField} />
          <TextField size="small" margin="none" label="출고창고" value={warehouseName} slotProps={readOnlyField} />
          <TextField size="small" margin="none" label="Location" value={locationCode || '전체'} slotProps={readOnlyField} />
        </Box>
        <Typography variant="caption" color="text.secondary" role="status" sx={{ minHeight: 20 }}>
          {hint}
        </Typography>
        {!valid ? <Alert severity="warning">출고창고를 먼저 선택해 주세요.</Alert> : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box
          sx={{ height: { xs: 320, md: 'auto' }, flex: { md: 1 }, minHeight: { md: 0 }, minWidth: 0 }}
          onDoubleClick={(event) => pick(rowOfEvent(event))}
          onKeyDown={onGridKeyDown}
        >
          <F1Grid
            ariaLabel="출고 LOT 목록"
            storageKey="materials-purchase-outbound-lot-picker-grid-v1"
            rows={rows}
            columns={COLUMNS}
            rowKey="pickKey"
            height="100%"
            loading={loading}
            showCheckbox={false}
            selectionMode="row"
            multiSelect={false}
            initialSelectedRowIds={initialSelection}
            rowFormPlugin={{ enabled: false }}
            allowAddRowInContextMenu={false}
            allowDuplicateRowInContextMenu={false}
            allowDeleteRowInContextMenu={false}
            canExportExcel={false}
            onSelectionChange={(ids) => setSelectedKey(ids[0] === undefined ? null : String(ids[0]))}
          />
        </Box>
      </Box>
    </CommonDialog>
  );
}
