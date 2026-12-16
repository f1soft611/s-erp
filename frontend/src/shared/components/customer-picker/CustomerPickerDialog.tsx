import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent, type MutableRefObject } from 'react';
import ClearIcon from '@mui/icons-material/Clear';
import SearchIcon from '@mui/icons-material/Search';
import { Alert, Box, Button, IconButton, InputAdornment, MenuItem, TextField, Typography } from '@mui/material';
import { CommonDialog } from '../CommonDialog';
import { F1Grid, type F1GridColumn } from '@f1soft/f1-grid';
import { fetchPickerCustomers, fetchPickerKind1Options } from './customerPicker.service';
import {
  CUSTOMER_PICKER_MAX_ROWS,
  type CustomerPickerDialogProps,
  type CustomerPickerKind1Option,
  type CustomerPickerOption,
  type CustomerPickerRow,
} from './customerPicker.types';

const GRID_COLUMNS: F1GridColumn<CustomerPickerRow>[] = [
  { field: 'customerId', headerName: 'No', type: 'rownumber', width: 56, align: 'center', editable: false, search: { hidden: true } },
  { field: 'customerCode', headerName: '거래처코드', width: 110, align: 'center', editable: false, search: { hidden: true } },
  { field: 'customerName', headerName: '거래처명', flex: 1, width: 220, editable: false, search: { hidden: true } },
  { field: 'custNameAbbr', headerName: '거래처약어', width: 180, editable: false, search: { hidden: true } },
  { field: 'businessNo', headerName: '사업자번호', width: 130, align: 'center', editable: false, search: { hidden: true } },
  { field: 'presidentName', headerName: '대표자명', width: 110, editable: false, search: { hidden: true } },
];

type Kind1Filter = { id: number | null; systemCode: string | null };

function toOption(row: CustomerPickerRow): CustomerPickerOption {
  return { ...row };
}

function message(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

type BodyProps = {
  initialKeyword: string;
  initialKind1: Kind1Filter;
  onChange: (value: CustomerPickerOption) => void;
  onPicked: () => void;
  /** 선택(또는 선택 해제)이 한 번 끝났는지. 도움창을 열 때마다 초기화된다. */
  doneRef: MutableRefObject<boolean>;
};

function CustomerPickerBody({ initialKeyword, initialKind1, onChange, onPicked, doneRef }: BodyProps) {
  const [options, setOptions] = useState<CustomerPickerKind1Option[] | null>(null);
  const [optionError, setOptionError] = useState('');
  const [keywordInput, setKeywordInput] = useState(initialKeyword);
  const [keyword, setKeyword] = useState(initialKeyword.trim());
  const [kind1, setKind1] = useState<Kind1Filter>(initialKind1);
  const [rows, setRows] = useState<CustomerPickerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    void fetchPickerKind1Options(controller.signal)
      .then((loaded) => {
        if (!cancelled) setOptions(loaded);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setOptionError(message(cause, '분류1 목록을 조회하지 못했습니다.'));
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  // 검색어·분류1이 바뀌면 렌더 중에 로딩 상태로 되돌린다(효과 안에서 동기적으로 상태를 바꾸지 않기 위한 패턴).
  const requestKey = `${keyword}|${kind1.id ?? ''}|${kind1.systemCode ?? ''}`;
  const [requested, setRequested] = useState<string | null>(null);
  if (requested !== requestKey) {
    setRequested(requestKey);
    setLoading(true);
    setError('');
    setSelectedId(null);
  }

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    void fetchPickerCustomers(
      { keyword, businessKind1: kind1.id, businessKind1SystemCode: kind1.systemCode },
      controller.signal,
    )
      .then((loaded) => {
        if (cancelled) return;
        setRows(loaded);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setRows([]);
        setError(message(cause, '거래처 목록을 조회하지 못했습니다.'));
        setLoading(false);
      });
    return () => {
      // 검색어·분류1을 바꾸면 이전 요청의 결과는 버린다.
      cancelled = true;
      controller.abort();
    };
  }, [keyword, kind1.id, kind1.systemCode]);

  // 시스템 코드로 열었으면 선택지를 읽은 뒤 그 코드에 해당하는 분류1을 선택칸에 보여 준다.
  const kind1Code = kind1.systemCode;
  const kind1Id = kind1.id
    ?? (kind1Code === null ? null : options?.find((option) => option.systemCode === kind1Code)?.id ?? null);
  const selectValue = options?.some((option) => option.id === kind1Id) ? String(kind1Id) : '';

  const pick = (row: CustomerPickerRow | undefined) => {
    // 선택은 한 번만 처리한다(부모가 선택에 반응해 다시 그려져도 같은 이벤트가 반복 호출되지 않게 한다).
    if (!row || doneRef.current) return;
    doneRef.current = true;
    onChange(toOption(row));
    onPicked();
  };

  const rowOfEvent = (event: MouseEvent<HTMLElement>): CustomerPickerRow | undefined => {
    const target = event.target as HTMLElement;
    const id = target.closest('[data-f1-grid-row-id]')?.getAttribute('data-f1-grid-row-id');
    return id == null ? undefined : rows.find((row) => String(row.customerId) === id);
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' || selectedId == null) return;
    event.preventDefault();
    pick(rows.find((row) => row.customerId === selectedId));
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setKeyword(keywordInput.trim());
  };

  const columns = useMemo(() => GRID_COLUMNS, []);
  const limited = rows.length >= CUSTOMER_PICKER_MAX_ROWS;

  return (
    // 영역 높이를 고정한다. 오류·안내 문구가 생겨도 도움창 크기는 그대로이고 목록 영역만 줄어든다.
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, height: { xs: 'auto', md: 460 } }}>
      <Box component="form" onSubmit={submitSearch} sx={{ display: 'flex', gap: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
        <TextField
          size="small"
          margin="none"
          label="통합검색"
          placeholder="코드·거래처명·약어·사업자번호·대표자명"
          value={keywordInput}
          onChange={(event) => setKeywordInput(event.target.value)}
          sx={{ flex: 1, minWidth: 200 }}
          slotProps={{
            htmlInput: { maxLength: 100 },
            input: { startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> },
          }}
        />
        <TextField
          select
          size="small"
          margin="none"
          label="분류1"
          value={selectValue}
          disabled={options === null}
          onChange={(event) => {
            const next = event.target.value === '' ? null : Number(event.target.value);
            setKind1({ id: next, systemCode: null });
          }}
          sx={{ width: { xs: '100%', sm: 200 }, flexShrink: 0 }}
          slotProps={{
            inputLabel: { shrink: true },
            select: { displayEmpty: true },
            input: {
              endAdornment: selectValue === '' ? undefined : (
                <InputAdornment position="end" sx={{ mr: 2.5 }}>
                  <IconButton
                    size="small"
                    edge="end"
                    aria-label="분류1 초기화"
                    onClick={() => setKind1({ id: null, systemCode: null })}
                    onMouseDown={(event) => event.stopPropagation()}
                  >
                    <ClearIcon fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        >
          <MenuItem value="">전체</MenuItem>
          {(options ?? []).map((option) => (
            <MenuItem key={option.id} value={String(option.id)}>{option.name}</MenuItem>
          ))}
        </TextField>
        <Button type="submit" variant="outlined" sx={{ flexShrink: 0 }}>검색</Button>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', minHeight: 28 }}>
        <Typography variant="caption" color={limited ? 'error' : 'text.secondary'} role={limited ? 'status' : undefined}>
          {limited
            ? `상위 ${CUSTOMER_PICKER_MAX_ROWS.toLocaleString()}건만 표시합니다. 검색어나 분류1로 좁혀 주세요.`
            : '거래처 행을 더블클릭하거나 선택한 뒤 Enter를 누르면 적용됩니다.'}
        </Typography>
      </Box>
      {optionError ? <Alert severity="error">{optionError}</Alert> : null}
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Box
        sx={{ height: { xs: 320, md: 'auto' }, flex: { md: 1 }, minHeight: { md: 0 }, minWidth: 0 }}
        onDoubleClick={(event) => pick(rowOfEvent(event))}
        onKeyDown={onGridKeyDown}
      >
        <F1Grid
          ariaLabel="거래처 목록"
          storageKey="customer-picker-grid-v1"
          rows={rows}
          columns={columns}
          rowKey="customerId"
          height="100%"
          loading={loading}
          showCheckbox={false}
          selectionMode="row"
          multiSelect={false}
          rowFormPlugin={{ enabled: false }}
          allowAddRowInContextMenu={false}
          allowDuplicateRowInContextMenu={false}
          allowDeleteRowInContextMenu={false}
          onSelectionChange={(ids) => setSelectedId(ids[0] === undefined ? null : Number(ids[0]))}
        />
      </Box>
    </Box>
  );
}

/**
 * 거래처 선택 도움창(단건). 위쪽 통합검색·분류1로 조회하고, 행을 더블클릭하면 거래처 정보를 돌려주고 닫힌다.
 * 열기 전에 `keyword`(통합검색어)와 `businessKind1`(분류1 ID) 또는 `businessKind1SystemCode`(예: PURCHASE)로 조건을 미리 정할 수 있고,
 * 창 안에서 검색어를 고치거나 분류1을 바꾸고 초기화(전체)해 다시 조회할 수 있다.
 * 사용 중인 거래처만 보이며 열면 즉시 `GET /api/v1/co/master/customers/picker`를 호출한다.
 */
export function CustomerPickerDialog({
  open,
  onClose,
  title = '거래처 선택',
  onChange,
  onClear,
  keyword = '',
  businessKind1 = null,
  businessKind1SystemCode = null,
}: CustomerPickerDialogProps) {
  const doneRef = useRef(false);
  useEffect(() => {
    doneRef.current = false;
  }, [open]);

  const clear = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onClear?.();
    onClose();
  };

  const initialKind1: Kind1Filter = businessKind1 != null
    ? { id: businessKind1, systemCode: null }
    : { id: null, systemCode: businessKind1SystemCode?.trim() ? businessKind1SystemCode.trim().toUpperCase() : null };

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title={title}
      description="통합검색이나 분류1로 조회한 뒤 거래처를 더블클릭해 선택하세요."
      size="lg"
      fullScreenOnMobile
      footerStart={onClear ? <Button color="inherit" onClick={clear}>선택 해제</Button> : undefined}
      actions={onClear ? <Button onClick={onClose}>취소</Button> : undefined}
    >
      <CustomerPickerBody
        initialKeyword={keyword}
        initialKind1={initialKind1}
        onChange={onChange}
        onPicked={onClose}
        doneRef={doneRef}
      />
    </CommonDialog>
  );
}
