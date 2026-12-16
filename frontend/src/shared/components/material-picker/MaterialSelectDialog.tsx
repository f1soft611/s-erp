import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent, type MutableRefObject } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import {
  Alert, Box, Button, Checkbox, Chip, InputAdornment, ListItemText, MenuItem, TextField, ToggleButton, Typography,
} from '@mui/material';
import { CommonDialog } from '../CommonDialog';
import { F1Grid, F1Tree, type F1GridColumn } from '@f1soft/f1-grid';
import { fetchPickerMaterialOptions, fetchPickerMaterials } from './materialPicker.service';
import {
  MATERIAL_PICKER_MAX_ROWS,
  type MaterialPickerCodeOption,
  type MaterialPickerCustomer,
  type MaterialPickerOption,
  type MaterialPickerRow,
  type MaterialPickerTradeType,
  type MaterialSelectDialogProps,
} from './materialPicker.types';

const GROUP_ACCOUNT = 'ITEM_TYPE';
const GROUP_UNIT = 'ITEM_UNIT';
const GROUP_KIND = 'MATERIAL_TYPE';
const GROUP_STORE = 'STORE_METHOD';
const GROUP_EXPIRY = 'EXPIRY_STATUS';
const EXPIRY_FALLBACK: Record<string, string> = { NONE: '없음', DAY: '일', MONTH: '개월', YEAR: '년' };
const DIVISION_LABELS: Record<string, string> = { GROUP: '품군', SPEC: '품규', SET: '셋트', ETC: '기타' };
const EMPTY_CODES: string[] = [];

function toOption(row: MaterialPickerRow): MaterialPickerOption {
  return { ...row };
}

function message(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

function normalizeCodes(codes: string[] | undefined): string[] {
  return Array.from(new Set((codes ?? []).map((code) => code.trim()).filter(Boolean)));
}

function normalizeMaxSelect(value: number | undefined): number | undefined {
  return value !== undefined && Number.isFinite(value) && value >= 1 ? Math.floor(value) : undefined;
}

function canSelect(option: MaterialPickerOption, allowedCodes: string[], includeParentContext: boolean): boolean {
  return !(includeParentContext && option.parentContextOnly === true)
    && (allowedCodes.length === 0 || allowedCodes.includes(option.materialTypeCode));
}

function won(value: number | null): string {
  return value == null ? '' : value.toLocaleString('ko-KR');
}

type Labels = (group: string, code: string) => string;

function buildColumns(
  labelOf: Labels,
  multiple: boolean,
  selectedIds: ReadonlySet<number>,
  isSelectable: (row: MaterialPickerRow) => boolean,
  onToggle: (option: MaterialPickerOption, checked: boolean) => void,
  showPrice: boolean,
  showWorkStandard: boolean,
): F1GridColumn<MaterialPickerRow>[] {
  const hidden = { search: { hidden: true } } as const;
  const columns: F1GridColumn<MaterialPickerRow>[] = [];
  if (showWorkStandard) {
    columns.push({
      field: 'workStandardRegistered', headerName: '작업표준서', width: 100, align: 'center', editable: false, ...hidden,
      renderCell: ({ row }) => (row.workStandardRegistered === ''
        ? null
        : (
          <Chip
            label={row.workStandardRegistered === 'Y' ? '등록' : '미등록'}
            size="small"
            color={row.workStandardRegistered === 'Y' ? 'success' : 'default'}
            variant="outlined"
            sx={{ height: 18, fontSize: 11 }}
          />
        )),
    });
  }
  columns.push(
    { field: 'materialId', headerName: 'No', type: 'rownumber', width: 56, align: 'center', editable: false, ...hidden },
  );
  if (multiple) {
    // 열 키가 겹치지 않도록 이 목록에서 보여 주지 않는 필드(materialSpec2)를 체크 열의 키로 쓴다.
    columns.push({
      field: 'materialSpec2', headerName: '선택', width: 56, align: 'center', editable: false, ...hidden,
      renderCell: ({ row }) => (
        <Checkbox
          size="small"
          checked={selectedIds.has(row.materialId)}
          disabled={!isSelectable(row)}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => onToggle(toOption(row), event.target.checked)}
          slotProps={{ input: { 'aria-label': `${row.materialName} 선택` } }}
        />
      ),
    });
  }
  columns.push(
    { field: 'materialTypeCode', headerName: '품목계정', width: 90, align: 'center', editable: false, ...hidden,
      getValue: (row) => labelOf(GROUP_ACCOUNT, row.materialTypeCode) },
    { field: 'materialDivisionCode', headerName: '품목구분', width: 80, align: 'center', editable: false, ...hidden,
      getValue: (row) => DIVISION_LABELS[row.materialDivisionCode] ?? row.materialDivisionCode },
    { field: 'materialCode', headerName: '품목코드', width: 100, align: 'center', editable: false, ...hidden },
    {
      field: 'materialName', headerName: '품목명', flex: 1, width: 220, editable: false, ...hidden,
      renderCell: ({ row }) => (
        <>
          <span>{row.materialName}</span>
          {row.parentAt === 'Y' ? (
            <Chip label="품군" size="small" color="primary" variant="outlined"
              sx={{ ml: 0.5, height: 16, fontSize: 10, flexShrink: 0, '& .MuiChip-label': { px: 0.5 } }} />
          ) : null}
        </>
      ),
    },
    { field: 'materialSpec', headerName: '품목규격', width: 150, editable: false, ...hidden },
    { field: 'unit', headerName: '단위', width: 70, align: 'center', editable: false, ...hidden,
      getValue: (row) => labelOf(GROUP_UNIT, row.unit) },
    { field: 'materialKind', headerName: '품목유형', width: 110, editable: false, ...hidden,
      getValue: (row) => labelOf(GROUP_KIND, row.materialKind) },
    { field: 'storeMethod', headerName: '보관방법', width: 100, editable: false, ...hidden,
      getValue: (row) => labelOf(GROUP_STORE, row.storeMethod) },
    {
      field: 'expiryedCount', headerName: '소비기한', width: 100, align: 'center', editable: false, ...hidden,
      getValue: (row) => (row.expiryedCount == null || row.expiryedStatus === 'NONE' || !row.expiryedStatus
        ? ''
        : `${row.expiryedCount}${labelOf(GROUP_EXPIRY, row.expiryedStatus)}`),
    },
  );
  if (showPrice) {
    columns.push(
      { field: 'unitPrice', headerName: '단가', width: 100, align: 'right', editable: false, ...hidden,
        getValue: (row) => won(row.unitPrice) || won(row.foreignUnitPrice) },
      { field: 'currency', headerName: '통화', width: 70, align: 'center', editable: false, ...hidden },
      { field: 'taxType', headerName: '부가세구분', width: 100, editable: false, ...hidden,
        getValue: (row) => (row.taxType ? `${row.taxType}${row.vatIncludedAt === 'Y' ? '(포함)' : ''}` : '') },
    );
  }
  // 단가는 화면 폭이 좁아도 바로 보이도록 단위 바로 뒤로 옮긴다.
  const priceFields = new Set<string>(['unitPrice', 'currency', 'taxType']);
  const priceColumns = columns.filter((column) => priceFields.has(String(column.field)));
  const rest = columns.filter((column) => !priceFields.has(String(column.field)));
  const unitIndex = rest.findIndex((column) => column.field === 'unit');
  return [...rest.slice(0, unitIndex + 1), ...priceColumns, ...rest.slice(unitIndex + 1)];
}

type BodyProps = {
  customer?: MaterialPickerCustomer;
  tradeType?: MaterialPickerTradeType;
  allowedCodes: string[];
  baseDate?: string;
  hierarchyOnly: boolean;
  includeParentContext: boolean;
  treeView: boolean;
  showWorkStandardStatus: boolean;
  initialKeyword: string;
  onChange: (value: MaterialPickerOption) => void;
  onPicked: () => void;
  /** 선택(또는 선택 해제)이 한 번 끝났는지. 도움창을 열 때마다 초기화된다. */
  doneRef: MutableRefObject<boolean>;
  /** 다건 선택이면 체크 열과 선택 도구가 생기고 더블클릭으로는 적용하지 않는다. */
  multiple: boolean;
  selected: MaterialPickerOption[];
  onToggle: (option: MaterialPickerOption, checked: boolean) => void;
  onSelectMany: (options: MaterialPickerOption[]) => void;
  onClearSelection: () => void;
  limitMessage: string;
};

function MaterialSelectBody({
  customer, tradeType, allowedCodes, baseDate, hierarchyOnly, includeParentContext, treeView, showWorkStandardStatus, initialKeyword, onChange, onPicked, doneRef, multiple, selected,
  onToggle, onSelectMany, onClearSelection, limitMessage,
}: BodyProps) {
  const [codeOptions, setCodeOptions] = useState<MaterialPickerCodeOption[] | null>(null);
  const [optionError, setOptionError] = useState('');
  const [keywordInput, setKeywordInput] = useState(initialKeyword);
  const [keyword, setKeyword] = useState(initialKeyword.trim());
  const [typeCodes, setTypeCodes] = useState<string[]>(EMPTY_CODES);
  const [includeAll, setIncludeAll] = useState(false);
  const [rows, setRows] = useState<MaterialPickerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const displayedErrors = [...new Set([optionError, error].filter((value) => value.length > 0))];
  const customerId = customer?.customerId ?? null;
  const allowedKey = allowedCodes.join(',');
  const effectiveCodes = typeCodes.length > 0 ? typeCodes : allowedCodes;
  const effectiveKey = effectiveCodes.join(',');

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    void fetchPickerMaterialOptions(controller.signal)
      .then((loaded) => {
        if (!cancelled) setCodeOptions(loaded);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setOptionError(message(cause, '품목 공통코드를 조회하지 못했습니다.'));
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  // 조건이 바뀌면 렌더 중에 로딩 상태로 되돌린다(효과 안에서 동기적으로 상태를 바꾸지 않기 위한 패턴).
  const requestKey = `${keyword}|${effectiveKey}|${includeAll}|${customerId ?? ''}|${tradeType ?? ''}|${baseDate ?? ''}|${hierarchyOnly}|${includeParentContext}|${showWorkStandardStatus}`;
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
    void fetchPickerMaterials(
      {
        keyword,
        materialTypeCodes: effectiveKey ? effectiveKey.split(',') : [],
        customerId,
        tradeType: tradeType ?? null,
        includeAll,
        baseDate,
        ...(hierarchyOnly ? { hierarchyOnly } : {}),
        ...(includeParentContext ? { includeParentContext } : {}),
        ...(showWorkStandardStatus ? { includeWorkStandard: true } : {}),
      },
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
        setError(message(cause, '품목 목록을 조회하지 못했습니다.'));
        setLoading(false);
      });
    return () => {
      // 조건을 바꾸면 이전 요청의 결과는 버린다.
      cancelled = true;
      controller.abort();
    };
  }, [keyword, effectiveKey, includeAll, customerId, tradeType, baseDate, hierarchyOnly, includeParentContext, showWorkStandardStatus]);

  const labelOf = useMemo<Labels>(() => {
    const names = new Map<string, string>();
    (codeOptions ?? []).forEach((option) => names.set(`${option.groupCode}|${option.itemCode}`, option.itemName));
    return (group, code) => (code ? names.get(`${group}|${code}`) ?? (group === GROUP_EXPIRY ? EXPIRY_FALLBACK[code] : undefined) ?? code : '');
  }, [codeOptions]);

  const accountChoices = useMemo(() => {
    const accounts = (codeOptions ?? []).filter((option) => option.groupCode === GROUP_ACCOUNT);
    if (allowedCodes.length === 0) return accounts.map((option) => ({ code: option.itemCode, name: option.itemName }));
    return allowedCodes.map((code) => ({ code, name: labelOf(GROUP_ACCOUNT, code) || code }));
    // allowedKey 가 같으면 allowedCodes 내용도 같다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeOptions, allowedKey, labelOf]);

  const selectedIds = useMemo(() => new Set(selected.map((option) => option.materialId)), [selected]);
  const isSelectable = useCallback(
    (row: MaterialPickerRow) => canSelect(row, allowedCodes, includeParentContext),
    [allowedCodes, includeParentContext],
  );
  const hasCustomer = customerId !== null;
  const showPrice = hasCustomer && Boolean(tradeType);
  const columns = useMemo(
    () => buildColumns(labelOf, multiple, selectedIds, isSelectable, onToggle, showPrice, showWorkStandardStatus),
    [labelOf, multiple, selectedIds, isSelectable, onToggle, showPrice, showWorkStandardStatus],
  );

  const pick = (row: MaterialPickerRow | undefined) => {
    // 선택은 한 번만 처리한다(부모가 선택에 반응해 다시 그려져도 같은 이벤트가 반복 호출되지 않게 한다).
    if (!row || doneRef.current || !isSelectable(row)) return;
    doneRef.current = true;
    onChange(toOption(row));
    onPicked();
  };

  const rowOfEvent = (event: MouseEvent<HTMLElement>): MaterialPickerRow | undefined => {
    const target = event.target as HTMLElement;
    const id = target.closest('[data-f1-grid-row-id]')?.getAttribute('data-f1-grid-row-id');
    return id == null ? undefined : rows.find((row) => String(row.materialId) === id);
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (multiple || event.key !== 'Enter' || selectedId == null) return;
    event.preventDefault();
    const targetId = (event.target as HTMLElement).closest('[data-f1-grid-row-id]')?.getAttribute('data-f1-grid-row-id');
    const targetRow = rows.find((row) => String(row.materialId) === targetId);
    if (targetRow && !isSelectable(targetRow)) return;
    pick(rows.find((row) => row.materialId === selectedId));
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setKeyword(keywordInput.trim());
  };

  const limited = rows.length >= MATERIAL_PICKER_MAX_ROWS;
  const hint = limitMessage
    || (limited
      ? `상위 ${MATERIAL_PICKER_MAX_ROWS.toLocaleString()}건만 표시합니다. 검색어나 품목계정으로 좁혀 주세요.`
      : hasCustomer && !includeAll
        ? '거래처에 단가가 등록된 품목만 보입니다. 전체 품목은 "전체 품목 보기"를 누르세요.'
        : multiple
          ? '체크박스로 품목을 고른 뒤 적용하세요. 검색·품목계정을 바꿔도 선택은 유지됩니다.'
          : '품목 행을 더블클릭하거나 선택한 뒤 Enter를 누르면 적용됩니다.');
  const hintIsAlert = Boolean(limitMessage) || limited;

  return (
    // 영역 높이를 고정한다. 오류·안내 문구가 생겨도 도움창 크기는 그대로이고 목록 영역만 줄어든다.
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, height: { xs: 'auto', md: 500 } }}>
      <Box component="form" onSubmit={submitSearch} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {hasCustomer ? (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
            <TextField
              size="small"
              margin="none"
              label="거래처"
              value={customer?.customerName ?? ''}
              sx={{ flex: 1, minWidth: 200 }}
              slotProps={{
                htmlInput: { readOnly: true, 'aria-label': '거래처' },
                inputLabel: { shrink: true },
              }}
            />
            <ToggleButton
              value="includeAll"
              size="small"
              selected={includeAll}
              onChange={() => setIncludeAll(!includeAll)}
              sx={{ flexShrink: 0, px: 1.5 }}
            >
              {includeAll ? '거래처 단가품목만 보기' : '전체 품목 보기'}
            </ToggleButton>
          </Box>
        ) : null}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
          <TextField
            size="small"
            margin="none"
            label="품목통합검색"
            placeholder="코드·품목명·규격"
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
            label="품목계정"
            value={typeCodes}
            disabled={codeOptions === null}
            onChange={(event) => {
              const next = event.target.value as unknown;
              setTypeCodes(typeof next === 'string' ? next.split(',').filter(Boolean) : (next as string[]));
            }}
            sx={{ width: { xs: '100%', sm: 220 }, flexShrink: 0 }}
            slotProps={{
              inputLabel: { shrink: true },
              select: {
                multiple: true,
                displayEmpty: true,
                renderValue: (value) => {
                  const codes = value as string[];
                  return codes.length === 0
                    ? '전체'
                    : codes.map((code) => accountChoices.find((choice) => choice.code === code)?.name ?? code).join(', ');
                },
              },
              htmlInput: { 'aria-label': '품목계정' },
            }}
          >
            {accountChoices.map((choice) => (
              <MenuItem key={choice.code} value={choice.code} dense>
                <Checkbox size="small" checked={typeCodes.includes(choice.code)} tabIndex={-1} disableRipple sx={{ p: 0.5, mr: 0.5 }} />
                <ListItemText primary={choice.name} />
              </MenuItem>
            ))}
          </TextField>
          <Button type="submit" variant="outlined" sx={{ flexShrink: 0 }}>검색</Button>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 28, flexWrap: 'wrap' }}>
        <Typography variant="caption" color={hintIsAlert ? 'error' : 'text.secondary'} role={hintIsAlert ? 'alert' : undefined} sx={{ flex: 1, minWidth: 0 }}>
          {hint}
        </Typography>
        {multiple ? (
          <>
            <Button size="small" disabled={rows.length === 0} onClick={() => onSelectMany(rows.map(toOption))}>현재 목록 전체 선택</Button>
            <Button size="small" color="inherit" disabled={selected.length === 0} onClick={onClearSelection}>선택 해제</Button>
          </>
        ) : null}
      </Box>
      {displayedErrors.map((displayedError) => <Alert key={displayedError} severity="error">{displayedError}</Alert>)}
      <Box
        sx={{ height: { xs: 320, md: 'auto' }, flex: { md: 1 }, minHeight: { md: 0 }, minWidth: 0 }}
        onMouseDownCapture={(event) => {
          const row = rowOfEvent(event);
          if (!row || isSelectable(row) || (event.target as HTMLElement).closest('button')) return;
          event.preventDefault();
          event.stopPropagation();
        }}
        onDoubleClick={multiple ? undefined : (event) => pick(rowOfEvent(event))}
        onKeyDown={onGridKeyDown}
      >
        {treeView ? (
          <F1Tree
            ariaLabel="품목 목록"
            storageKey={multiple ? 'material-picker-tree-multi-v1' : 'material-picker-tree-v1'}
            rows={rows}
            columns={columns}
            rowKey="materialId"
            parentKey="parentMaterialId"
            treeColumn="materialName"
            defaultExpandAll
            height="100%"
            loading={loading}
            showCheckbox={false}
            selectionMode="row"
            multiSelect={false}
            isRowSelectable={isSelectable}
            rowFormPlugin={{ enabled: false }}
            allowAddRowInContextMenu={false}
            allowDuplicateRowInContextMenu={false}
            allowDeleteRowInContextMenu={false}
            canExportExcel={false}
            onSelectionChange={(ids) => {
              const id = ids[0] === undefined ? null : Number(ids[0]);
              setSelectedId(id !== null && rows.some((row) => row.materialId === id && isSelectable(row)) ? id : null);
            }}
          />
        ) : (
          <F1Grid
            ariaLabel="품목 목록"
            storageKey={multiple ? 'material-picker-grid-multi-v1' : 'material-picker-grid-v1'}
            rows={rows}
            columns={columns}
            rowKey="materialId"
            height="100%"
            loading={loading}
            showCheckbox={false}
            selectionMode="row"
            multiSelect={false}
            isRowSelectable={isSelectable}
            rowFormPlugin={{ enabled: false }}
            allowAddRowInContextMenu={false}
            allowDuplicateRowInContextMenu={false}
            allowDeleteRowInContextMenu={false}
            onSelectionChange={(ids) => {
              const id = ids[0] === undefined ? null : Number(ids[0]);
              setSelectedId(id !== null && rows.some((row) => row.materialId === id && isSelectable(row)) ? id : null);
            }}
          />
        )}
      </Box>
    </Box>
  );
}

/**
 * 품목 선택 도움창. 통합검색·품목계정(여러 개 선택)으로 조회한다. 사용 중인 품목만 보이며 열면 즉시 `GET /api/v1/co/master/materials/picker`를 호출한다.
 * `customer`(와 `tradeType`)를 주면 그 거래처에 단가가 연결된 품목을 먼저 보여 주고 "전체 품목 보기"로 전체 품목을 볼 수 있다(거래처는 읽기 전용).
 * `materialTypeCodes`는 허용 품목계정으로, 서버가 이 계정의 품목만 돌려주고 계정 콤보에도 이 계정만 보인다.
 * `includeParentContext`는 허용 계정 검색 결과의 부모를 트리 문맥으로 함께 보여 주되, 선택은 계속 허용 계정으로 제한한다.
 * 품군을 조회하면 그 품군의 품규도 함께 보인다.
 * 기본(단건)은 행을 더블클릭하면 `MaterialPickerOption`을 돌려주고 닫힌다. `selectionMode="multiple"`이면 체크박스로 여러 건을 고르고 "적용(N건)"을 누를 때 배열을 돌려준다.
 */
export function MaterialSelectDialog(props: MaterialSelectDialogProps) {
  const {
    open, onClose, title = '품목 선택', customer, tradeType, keyword = '', baseDate,
    hierarchyOnly = false, includeParentContext = false, treeView = false, showWorkStandardStatus = false,
  } = props;
  const multiple = props.selectionMode === 'multiple';
  const maxSelect = props.selectionMode === 'multiple' ? normalizeMaxSelect(props.maxSelect) : undefined;
  const allowedKey = normalizeCodes(props.materialTypeCodes).join(',');
  const allowedCodes = useMemo(() => (allowedKey ? allowedKey.split(',') : EMPTY_CODES), [allowedKey]);
  const isSelectable = (option: MaterialPickerOption) => canSelect(option, allowedCodes, includeParentContext);
  const doneRef = useRef(false);
  const [selected, setSelected] = useState<MaterialPickerOption[]>([]);
  const [limitMessage, setLimitMessage] = useState('');
  const [wasOpen, setWasOpen] = useState(false);

  // 열 때마다 새로 선택할 수 있도록 되돌린다(렌더 중 상태 정리 패턴).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      const initial = props.selectionMode === 'multiple' ? (props.selected ?? []).filter(isSelectable) : [];
      setSelected(maxSelect === undefined ? initial : initial.slice(0, maxSelect));
      setLimitMessage('');
    }
  }
  useEffect(() => {
    doneRef.current = false;
  }, [open]);

  const limitText = maxSelect === undefined ? '' : `최대 ${maxSelect}건까지 선택할 수 있습니다.`;
  const toggle = (option: MaterialPickerOption, checked: boolean) => {
    if (checked && !isSelectable(option)) return;
    if (!checked) {
      setSelected((current) => current.filter((item) => item.materialId !== option.materialId));
      setLimitMessage('');
      return;
    }
    if (selected.some((item) => item.materialId === option.materialId)) return;
    if (maxSelect !== undefined && selected.length >= maxSelect) {
      setLimitMessage(limitText);
      return;
    }
    setSelected([...selected, option]);
    setLimitMessage('');
  };
  const selectMany = (options: MaterialPickerOption[]) => {
    const next = [...selected];
    let exceeded = false;
    options.forEach((option) => {
      if (!isSelectable(option)) return;
      if (next.some((item) => item.materialId === option.materialId)) return;
      if (maxSelect !== undefined && next.length >= maxSelect) {
        exceeded = true;
        return;
      }
      next.push(option);
    });
    setSelected(next);
    setLimitMessage(exceeded ? limitText : '');
  };

  const clear = () => {
    if (doneRef.current || props.selectionMode === 'multiple') return;
    doneRef.current = true;
    props.onClear?.();
    onClose();
  };
  const apply = () => {
    if (doneRef.current || props.selectionMode !== 'multiple') return;
    doneRef.current = true;
    props.onApply(selected.filter(isSelectable));
    onClose();
  };
  const onChange = props.selectionMode === 'multiple' ? () => undefined : props.onChange;
  const onClear = props.selectionMode === 'multiple' ? undefined : props.onClear;

  return (
    <CommonDialog
      open={open}
      onClose={onClose}
      title={title}
      description={multiple
        ? '품목을 체크해 선택한 뒤 적용하세요. 검색을 바꿔도 선택은 유지됩니다.'
        : '통합검색이나 품목계정으로 조회한 뒤 품목을 더블클릭해 선택하세요.'}
      size="lg"
      fullScreenOnMobile
      footerStart={multiple
        ? <Typography variant="body2" sx={{ fontWeight: 600 }}>선택 {selected.length}건</Typography>
        : onClear ? <Button color="inherit" onClick={clear}>선택 해제</Button> : undefined}
      actions={multiple
        ? (
          <>
            <Button onClick={onClose}>취소</Button>
            <Button variant="contained" onClick={apply}>적용({selected.length}건)</Button>
          </>
        )
        : onClear ? <Button onClick={onClose}>취소</Button> : undefined}
    >
      <MaterialSelectBody
        customer={customer}
        tradeType={tradeType}
        allowedCodes={allowedCodes}
        baseDate={baseDate}
        hierarchyOnly={hierarchyOnly}
        includeParentContext={includeParentContext}
        treeView={treeView}
        showWorkStandardStatus={showWorkStandardStatus}
        initialKeyword={keyword}
        onChange={onChange}
        onPicked={onClose}
        doneRef={doneRef}
        multiple={multiple}
        selected={selected}
        onToggle={toggle}
        onSelectMany={selectMany}
        onClearSelection={() => { setSelected([]); setLimitMessage(''); }}
        limitMessage={limitMessage}
      />
    </CommonDialog>
  );
}
