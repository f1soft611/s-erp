import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import { Alert, Box, Button, Chip, InputAdornment, TextField, Typography } from '@mui/material';
import { CommonDialog } from '../CommonDialog';
import { F1Grid, type F1GridColumn } from '@f1soft/f1-grid';
import { fetchPickerLocations, formatLocationLabel, locationKindLabel } from './locationPicker.service';
import type { LocationPickerRow, LocationSelectDialogProps } from './locationPicker.types';

function message(cause: unknown): string {
  return cause instanceof Error && cause.message ? cause.message : '위치 목록을 조회하지 못했습니다.';
}

const COLUMNS: F1GridColumn<LocationPickerRow>[] = [
  {
    field: 'defaultAt', headerName: '구분', width: 80, align: 'center', editable: false, search: { hidden: true },
    getValue: locationKindLabel,
    renderCell: ({ row }) => {
      const kind = locationKindLabel(row);
      return kind
        ? <Chip label={kind} size="small" color={kind === '기본' ? 'primary' : 'default'} variant={kind === '기본' ? 'filled' : 'outlined'} sx={{ height: 18, fontSize: 11 }} />
        : null;
    },
  },
  { field: 'locationCode', headerName: '위치코드', width: 140, editable: false, search: { hidden: true } },
  { field: 'locationName', headerName: '위치명', flex: 1, width: 220, editable: false, search: { hidden: true } },
];

/**
 * 위치(Location) 선택 도움창. 창고의 사용 중 Location을 `GET /api/v1/co/master/locations/picker`로 조회한다.
 * 품목을 넘기면 그 품목의 기본·지정 위치가 위에 오고(서버 정렬), 그 아래 지정되지 않은 위치도 고를 수 있다.
 * [선택]·행 더블클릭·Enter로 고르면 `onChange`, [미지정]은 `onClear`를 호출하고 닫는다. 닫으면 값을 바꾸지 않는다.
 * 위치를 고르기만 하며, 품목 지정·기본 위치 설정은 Location관리 메뉴에서 한다.
 */
export function LocationSelectDialog({
  open,
  onClose,
  title = '위치 선택',
  warehouseId,
  warehouseName,
  materialId = null,
  materialLabel,
  value = '',
  onChange,
  onClear,
}: LocationSelectDialogProps) {
  const doneRef = useRef(false);
  const [wasOpen, setWasOpen] = useState(false);
  const [keywordInput, setKeywordInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [rows, setRows] = useState<LocationPickerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  // 열 때마다 검색어·결과·선택을 되돌린다(렌더 중 상태 정리 패턴).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setKeywordInput('');
      setKeyword('');
      setRows([]);
      setError('');
      setSelectedCode(null);
    }
  }
  useEffect(() => {
    doneRef.current = false;
  }, [open]);

  const validWarehouse = warehouseId != null && Number.isSafeInteger(warehouseId) && warehouseId > 0;
  // 조건이 바뀌면 렌더 중에 로딩 상태로 되돌린다(효과 안에서 동기적으로 상태를 바꾸지 않기 위한 패턴).
  const requestKey = open && validWarehouse ? `${warehouseId}|${materialId ?? ''}|${keyword}` : null;
  const [requested, setRequested] = useState<string | null>(null);
  if (requested !== requestKey) {
    setRequested(requestKey);
    if (requestKey !== null) {
      setLoading(true);
      setError('');
    }
  }

  useEffect(() => {
    if (!open || warehouseId == null || !validWarehouse) return undefined;
    const controller = new AbortController();
    let cancelled = false;
    void fetchPickerLocations({ warehouseId, materialId, keyword }, controller.signal)
      .then((loaded) => {
        if (cancelled) return;
        setRows(loaded);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(message(cause));
        setLoading(false);
      });
    return () => {
      // 검색어를 바꾸면 이전 요청은 중단하고 결과도 버린다.
      cancelled = true;
      controller.abort();
    };
  }, [open, validWarehouse, warehouseId, materialId, keyword]);

  const selectedRow = useMemo(
    () => (selectedCode == null ? undefined : rows.find((row) => row.locationCode === selectedCode)),
    [rows, selectedCode],
  );
  const currentName = rows.find((row) => row.locationCode === value)?.locationName;
  const initialSelection = useMemo(() => (value ? [value] : undefined), [value]);

  const pick = (row: LocationPickerRow | undefined) => {
    // 선택은 한 번만 처리한다(부모가 선택에 반응해 다시 그려져도 같은 이벤트가 반복 호출되지 않게 한다).
    if (!row || doneRef.current) return;
    doneRef.current = true;
    onChange({ ...row });
    onClose();
  };

  const clear = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onClear();
    onClose();
  };

  const rowOfEvent = (event: MouseEvent<HTMLElement>): LocationPickerRow | undefined => {
    const target = event.target as HTMLElement;
    const id = target.closest('[data-f1-grid-row-id]')?.getAttribute('data-f1-grid-row-id');
    return id == null ? undefined : rows.find((row) => row.locationCode === id);
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || !selectedRow) return;
    event.preventDefault();
    pick(selectedRow);
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setKeyword(keywordInput.trim());
  };

  const empty = validWarehouse && !loading && !error && rows.length === 0;
  const hint = !validWarehouse
    ? ''
    : empty
      ? (keyword ? '검색어에 맞는 사용 중 위치가 없습니다.' : '이 창고에 사용 중인 위치가 없습니다.') + ' [미지정]을 선택할 수 있습니다.'
      : '기본·지정 위치가 위에 표시됩니다. 행을 더블클릭하거나 선택한 뒤 Enter를 누르면 적용됩니다.';
  const readOnlyField = { htmlInput: { readOnly: true }, inputLabel: { shrink: true } };

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title={title}
      closeButtonLabel="위치 선택 창 닫기"
      description="입고할 보관위치를 고르세요. 품목 지정·기본 위치 설정은 Location관리에서 합니다."
      size="md"
      fullScreenOnMobile
      footerStart={<Button color="inherit" onClick={clear}>미지정</Button>}
      actions={(
        <>
          <Button onClick={onClose}>닫기</Button>
          <Button variant="contained" disabled={!selectedRow} onClick={() => pick(selectedRow)}>선택</Button>
        </>
      )}
    >
      {/* 영역 높이를 고정한다. 오류·안내 문구가 생겨도 도움창 크기는 그대로이고 목록 영역만 줄어든다. */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, height: { xs: 'auto', md: 460 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
            gap: 1,
            pt: 0.5,
          }}
        >
          <TextField size="small" margin="none" label="창고" value={warehouseName} slotProps={readOnlyField} />
          <TextField size="small" margin="none" label="품목" value={materialLabel ?? ''} slotProps={readOnlyField} />
          <TextField
            size="small"
            margin="none"
            label="현재 위치"
            value={formatLocationLabel(value, currentName)}
            slotProps={readOnlyField}
          />
        </Box>
        <Box component="form" onSubmit={submitSearch} sx={{ display: 'flex', gap: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
          <TextField
            size="small"
            margin="none"
            label="위치 검색"
            placeholder="위치 코드·이름"
            value={keywordInput}
            disabled={!validWarehouse}
            onChange={(event) => setKeywordInput(event.target.value)}
            sx={{ flex: 1, minWidth: 200 }}
            slotProps={{
              htmlInput: { maxLength: 100 },
              input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> },
            }}
          />
          <Button type="submit" variant="outlined" disabled={!validWarehouse} sx={{ flexShrink: 0 }}>검색</Button>
        </Box>
        <Typography
          variant="caption"
          color="text.secondary"
          role="status"
          sx={{ minHeight: 20 }}
        >
          {hint}
        </Typography>
        {!validWarehouse ? <Alert severity="warning">입고창고를 먼저 선택해 주세요.</Alert> : null}
        {error ? <Alert severity="error">{error}</Alert> : null}
        <Box
          sx={{ height: { xs: 320, md: 'auto' }, flex: { md: 1 }, minHeight: { md: 0 }, minWidth: 0 }}
          onDoubleClick={(event) => pick(rowOfEvent(event))}
          onKeyDown={onGridKeyDown}
        >
          <F1Grid
            ariaLabel="위치 목록"
            storageKey="location-picker-grid-v1"
            rows={rows}
            columns={COLUMNS}
            rowKey="locationCode"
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
            onSelectionChange={(ids) => setSelectedCode(ids[0] === undefined ? null : String(ids[0]))}
          />
        </Box>
      </Box>
    </CommonDialog>
  );
}
