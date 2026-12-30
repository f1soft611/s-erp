import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  Badge,
  Box,
  Button,
  Checkbox,
  Chip,
  Divider,
  FormControl,
  FormHelperText,
  IconButton,
  InputLabel,
  ListItemText,
  MenuItem,
  Paper,
  Portal,
  Select,
  TextField,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { DateEditor } from '@f1soft/f1-grid/editing/DateEditor';
import { normalizeDateInput } from '@f1soft/f1-grid/editing/dateInput';
import { MonthEditor } from '@f1soft/f1-grid/editing/MonthEditor';
import {
  formatMonthValue,
  normalizeMonthInput,
} from '@f1soft/f1-grid/editing/monthInput';
import { useF1GridFormattedInput } from '@f1soft/f1-grid/editing/useF1GridFormattedInput';
import { QUICK_DATE_PRESETS, resolveQuickDate } from './page-search/quickDates';
import { getSystemDate } from '../services/systemDateService';
import dayjs from 'dayjs';
import { getDependentOptions } from './page-search/searchFields';
import type {
  PageSearchField,
  PageSearchFieldValue,
} from './page-search/searchFields';

type SearchRenderBlock =
  | { group: string; fields: PageSearchField[] }
  | { field: PageSearchField };

const EMPTY_SEARCH_FIELDS: PageSearchField[] = [];
const EMPTY_SEARCH_VALUES: Record<string, PageSearchFieldValue> = {};
// 가로 모드처럼 남은 높이가 아주 작아도 조건을 조작할 수 있는 최소 패널 높이
const MIN_DETAIL_PANEL_HEIGHT = 240;

type PageSearchTextFieldProps = {
  field: PageSearchField;
  value: PageSearchFieldValue;
  onChange: (value: string) => void;
  error?: boolean;
};

function PageSearchTextField({
  field,
  value,
  onChange,
  error = false,
}: PageSearchTextFieldProps) {
  const inputValue =
    value == null || typeof value === 'object' ? '' : String(value);
  const { inputRef, handleChange } = useF1GridFormattedInput({
    value: inputValue,
    inputFormat: field.inputFormat,
    sanitizeInput: field.sanitizeInput,
    onChange,
  });

  return (
    <TextField
      fullWidth
      size="small"
      margin="none"
      type={
        ['number', 'decimal', 'currency'].includes(field.type)
          ? 'number'
          : 'text'
      }
      label={field.label}
      required={field.required}
      error={error}
      helperText={error ? '필수 입력입니다.' : undefined}
      value={inputValue}
      inputRef={inputRef}
      onChange={handleChange}
      slotProps={{ htmlInput: { 'aria-label': field.label } }}
    />
  );
}

function groupSearchFields(fields: PageSearchField[]): SearchRenderBlock[] {
  const blocks: SearchRenderBlock[] = [];

  fields.forEach((field) => {
    if (!field.group) {
      blocks.push({ field });
      return;
    }

    const lastBlock = blocks[blocks.length - 1];
    if (lastBlock && 'group' in lastBlock && lastBlock.group === field.group) {
      lastBlock.fields.push(field);
      return;
    }

    blocks.push({ group: field.group, fields: [field] });
  });

  return blocks;
}

export type PageSearchAreaProps = {
  mode?: 'page' | 'dialog';
  children?: ReactNode;
  searchField?: ReactNode;
  onDefaultSearch?: () => void;
  detailFields?: PageSearchField[];
  detailValues?: Record<string, PageSearchFieldValue>;
  appliedDetailValues?: Record<string, PageSearchFieldValue>;
  defaultValues?: Record<string, PageSearchFieldValue>;
  onDetailValuesChange?: (values: Record<string, PageSearchFieldValue>) => void;
  onDetailSearch?: (values: Record<string, PageSearchFieldValue>) => void;
  onDetailReset?: (values: Record<string, PageSearchFieldValue>) => void;
  onDetailClose?: () => void;
  onDetailOpenChange?: (open: boolean) => void;
  detailLoading?: boolean;
  detailExtraContent?: ReactNode;
  detailExtraActiveFilterCount?: number;
};

function getFieldValue(
  values: Record<string, PageSearchFieldValue>,
  field: PageSearchField,
  defaultValues: Record<string, PageSearchFieldValue>,
): PageSearchFieldValue {
  if (values[field.field] !== undefined) return values[field.field];
  if (defaultValues[field.field] !== undefined) {
    return defaultValues[field.field];
  }
  return field.type === 'date' ? { from: '', to: '' } : '';
}

function mergeSearchValues(
  defaults: Record<string, PageSearchFieldValue>,
  values: Record<string, PageSearchFieldValue>,
): Record<string, PageSearchFieldValue> {
  return { ...defaults, ...values };
}

/** multiple select의 쉼표 구분 값을 선택 코드 배열로 바꾼다. */
function splitMultiValue(value: PageSearchFieldValue | undefined): string[] {
  if (value === null || value === undefined || typeof value === 'object') return [];
  return String(value).split(',').map((item) => item.trim()).filter(Boolean);
}

function getDateValue(value: PageSearchFieldValue, key: 'from' | 'to'): string {
  if (!value || typeof value !== 'object') return '';
  return value[key] ?? '';
}

function isFieldValueEmpty(
  field: PageSearchField,
  value: PageSearchFieldValue | undefined,
): boolean {
  if (value === undefined) return true;
  if (field.type === 'date') {
    return !getDateValue(value, 'from').trim() && !getDateValue(value, 'to').trim();
  }
  if (value === null || value === undefined) return true;
  return typeof value === 'string' && value.trim() === '';
}

function areSearchValuesEqual(
  current: Record<string, PageSearchFieldValue>,
  next: Record<string, PageSearchFieldValue>,
): boolean {
  const keys = new Set([...Object.keys(current), ...Object.keys(next)]);
  for (const key of keys) {
    const currentValue = current[key];
    const nextValue = next[key];
    if (currentValue === nextValue) continue;
    if (
      currentValue &&
      nextValue &&
      typeof currentValue === 'object' &&
      typeof nextValue === 'object' &&
      currentValue.from === nextValue.from &&
      currentValue.to === nextValue.to
    ) {
      continue;
    }
    return false;
  }
  return true;
}

export function PageSearchArea({
  mode = 'page',
  children,
  searchField,
  onDefaultSearch,
  detailFields = EMPTY_SEARCH_FIELDS,
  detailValues = EMPTY_SEARCH_VALUES,
  appliedDetailValues = EMPTY_SEARCH_VALUES,
  defaultValues = EMPTY_SEARCH_VALUES,
  onDetailValuesChange,
  onDetailSearch,
  onDetailReset,
  onDetailClose,
  onDetailOpenChange,
  detailLoading = false,
  detailExtraContent,
  detailExtraActiveFilterCount = 0,
}: PageSearchAreaProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const [draftValues, setDraftValues] = useState(() =>
    mergeSearchValues(defaultValues, detailValues),
  );
  const [dateErrors, setDateErrors] = useState<Record<string, boolean>>({});
  const [quickDateError, setQuickDateError] = useState(false);
  const [requiredErrors, setRequiredErrors] = useState<Record<string, boolean>>(
    {},
  );
  const [pendingRemovalFields, setPendingRemovalFields] = useState<
    Record<string, boolean>
  >({});
  const [previousDraftInputs, setPreviousDraftInputs] = useState({
    defaultValues,
    detailValues,
  });
  const [previousRemovalInputs, setPreviousRemovalInputs] = useState({
    appliedDetailValues,
    detailFields,
  });
  const draftValuesRef = useRef(draftValues);
  const quickDateRequestsRef = useRef(new Map<string, symbol>());
  const detailPanelRef = useRef<HTMLDivElement>(null);

  if (
    previousDraftInputs.defaultValues !== defaultValues ||
    previousDraftInputs.detailValues !== detailValues
  ) {
    setPreviousDraftInputs({ defaultValues, detailValues });
    const resolvedValues = mergeSearchValues(defaultValues, detailValues);
    if (!areSearchValuesEqual(draftValues, resolvedValues)) {
      setDraftValues(resolvedValues);
    }
  }

  if (
    previousRemovalInputs.appliedDetailValues !== appliedDetailValues ||
    previousRemovalInputs.detailFields !== detailFields
  ) {
    setPreviousRemovalInputs({ appliedDetailValues, detailFields });
    const next = Object.fromEntries(
      Object.entries(pendingRemovalFields).filter(([fieldName]) => {
        const field = detailFields.find((candidate) => candidate.field === fieldName);
        return (
          field !== undefined &&
          !isFieldValueEmpty(field, appliedDetailValues[fieldName])
        );
      }),
    );
    if (Object.keys(next).length !== Object.keys(pendingRemovalFields).length) {
      setPendingRemovalFields(next);
    }
  }

  useLayoutEffect(() => {
    const resolvedValues = mergeSearchValues(defaultValues, detailValues);
    if (!areSearchValuesEqual(draftValuesRef.current, resolvedValues)) {
      quickDateRequestsRef.current.clear();
    }
    draftValuesRef.current = resolvedValues;
  }, [defaultValues, detailValues]);

  // 패널은 절대 위치라 화면 아래로 넘치면 스크롤할 수 없으므로 남은 화면 높이로 제한한다.
  useLayoutEffect(() => {
    if (!detailOpen || mode === 'dialog') return undefined;
    const updateMaxHeight = () => {
      const panel = detailPanelRef.current;
      if (!panel) return;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const available = viewportHeight - panel.getBoundingClientRect().top;
      panel.style.maxHeight = `${Math.max(available, MIN_DETAIL_PANEL_HEIGHT)}px`;
    };
    updateMaxHeight();
    window.addEventListener('resize', updateMaxHeight);
    window.visualViewport?.addEventListener('resize', updateMaxHeight);
    return () => {
      window.removeEventListener('resize', updateMaxHeight);
      window.visualViewport?.removeEventListener('resize', updateMaxHeight);
    };
  }, [detailOpen, mode]);

  useEffect(() => {
    const requests = quickDateRequestsRef.current;
    return () => requests.clear();
  }, []);

  /** 부모 필드를 따르는 모든 자식 필드(자식의 자식 포함). */
  const dependentFieldsOf = (parentName: string): PageSearchField[] => {
    const found: PageSearchField[] = [];
    const queue = [parentName];
    while (queue.length > 0) {
      const name = queue.shift() as string;
      for (const candidate of detailFields) {
        if (candidate.dependsOn === name && !found.includes(candidate)) {
          found.push(candidate);
          queue.push(candidate.field);
        }
      }
    }
    return found;
  };

  const readParentValue = (
    field: PageSearchField,
    values: Record<string, PageSearchFieldValue>,
  ): PageSearchFieldValue | undefined => {
    const parent = detailFields.find((candidate) => candidate.field === field.dependsOn);
    return parent ? getFieldValue(values, parent, defaultValues) : undefined;
  };

  const clearDependentValues = (
    parentName: string,
    values: Record<string, PageSearchFieldValue>,
  ) => {
    const next = { ...values };
    const cleared: PageSearchField[] = [];
    for (const child of dependentFieldsOf(parentName)) {
      if (!isFieldValueEmpty(child, getFieldValue(next, child, defaultValues))) {
        next[child.field] = '';
        cleared.push(child);
      }
    }
    return { next, cleared };
  };

  const updateValue = (field: string, value: PageSearchFieldValue) => {
    quickDateRequestsRef.current.delete(field);
    let next = { ...draftValuesRef.current, [field]: value };
    const changedField = detailFields.find((candidate) => candidate.field === field);
    if (changedField && dependentFieldsOf(field).length > 0) {
      const previous = getFieldValue(draftValuesRef.current, changedField, defaultValues);
      if (JSON.stringify(previous) !== JSON.stringify(value)) {
        next = clearDependentValues(field, next).next;
      }
    }
    draftValuesRef.current = next;
    setDraftValues(next);
    setPendingRemovalFields((current) => {
      if (!current[field]) return current;
      const nextPending = { ...current };
      delete nextPending[field];
      return nextPending;
    });
    setRequiredErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([key]) => key !== field && !key.startsWith(`${field}.`),
        ),
      ),
    );
    onDetailValuesChange?.(next);
  };

  const applyQuickDate = async (
    field: PageSearchField,
    preset: (typeof QUICK_DATE_PRESETS)[number],
  ) => {
    const request = Symbol();
    quickDateRequestsRef.current.set(field.field, request);
    try {
      const today = await getSystemDate();
      if (quickDateRequestsRef.current.get(field.field) !== request) return;
      const range = resolveQuickDate(preset, dayjs(today));
      setQuickDateError(false);
      setDateErrors((current) => {
        const next = { ...current };
        delete next[`${field.field}.from`];
        delete next[`${field.field}.to`];
        return next;
      });
      updateValue(field.field, range);
    } catch {
      if (quickDateRequestsRef.current.get(field.field) !== request) return;
      quickDateRequestsRef.current.delete(field.field);
      setQuickDateError(true);
    }
  };

  const closeDetails = () => {
    quickDateRequestsRef.current.clear();
    setDetailOpen(false);
    onDetailOpenChange?.(false);
    onDetailClose?.();
  };

  const updateDateValue = (
    field: PageSearchField,
    endpoint: 'from' | 'to',
    input: string,
    commit = false,
  ) => {
    const normalized = input ? normalizeDateInput(input) : '';
    const invalid = Boolean(input && !normalized);
    if (commit || !invalid) {
      setDateErrors((current) => ({
        ...current,
        [`${field.field}.${endpoint}`]: invalid,
      }));
    }
    if (commit && invalid) return;
    const value = getFieldValue(draftValues, field, defaultValues);
    updateValue(field.field, {
      from: getDateValue(value, 'from'),
      to: getDateValue(value, 'to'),
      [endpoint]: commit ? normalized : input,
    });
  };

  const validateSearchValues = (
    values: Record<string, PageSearchFieldValue>,
  ) => {
    const next = { ...values };
    const nextDateErrors: Record<string, boolean> = {};
    const nextRequiredErrors: Record<string, boolean> = {};
    for (const field of detailFields) {
      const value = getFieldValue(values, field, defaultValues);
      if (field.type === 'date') {
        const range = { from: '', to: '' };
        for (const endpoint of ['from', 'to'] as const) {
          const input = getDateValue(value, endpoint).trim();
          const normalized = input ? normalizeDateInput(input) : '';
          const errorKey = `${field.field}.${endpoint}`;
          if (input && !normalized) {
            nextDateErrors[errorKey] = true;
          } else if (field.required && !normalized) {
            nextRequiredErrors[errorKey] = true;
          }
          range[endpoint] = normalized;
        }
        if (
          values[field.field] !== undefined ||
          defaultValues[field.field] !== undefined
        ) {
          next[field.field] = range;
        }
      } else if (
        field.required &&
        (value === null ||
          value === undefined ||
          (typeof value === 'string' && value.trim() === ''))
      ) {
        nextRequiredErrors[field.field] = true;
      } else if (
        field.type === 'month' &&
        typeof value === 'string' &&
        value.trim() !== '' &&
        !normalizeMonthInput(value)
      ) {
        nextDateErrors[field.field] = true;
      }
    }
    setDateErrors(nextDateErrors);
    setRequiredErrors(nextRequiredErrors);
    if (
      Object.keys(nextDateErrors).length > 0 ||
      Object.keys(nextRequiredErrors).length > 0
    ) {
      return null;
    }
    for (const field of detailFields) {
      if (!field.dependsOn || next[field.field] === undefined) continue;
      const parent = detailFields.find((candidate) => candidate.field === field.dependsOn);
      if (
        parent &&
        isFieldValueEmpty(parent, getFieldValue(next, parent, defaultValues)) &&
        !isFieldValueEmpty(field, next[field.field])
      ) {
        next[field.field] = '';
      }
    }
    return next;
  };

  const searchDetails = () => {
    const next = validateSearchValues(draftValues);
    if (!next) return;
    draftValuesRef.current = next;
    setDraftValues(next);
    if (!areSearchValuesEqual(draftValues, next)) {
      onDetailValuesChange?.(next);
    }
    onDetailSearch?.(next);
    closeDetails();
  };

  const renderSearchField = (field: PageSearchField) => {
    const value = getFieldValue(draftValues, field, defaultValues);
    const span = field.searchSpan ?? 1;
    const gridColumn = {
      xs: 'span 1',
      sm: `span ${Math.min(span, 2)}`,
      md: `span ${span}`,
    };

    const isDependent = field.dependsOn !== undefined;
    const selectOptions = isDependent
      ? getDependentOptions(field, readParentValue(field, draftValues))
      : (field.options ?? []);
    const rawSelectValue = value === null || value === undefined ? '' : String(value);
    const selectValue =
      isDependent && !selectOptions.some((option) => String(option.value) === rawSelectValue)
        ? ''
        : rawSelectValue;
    const selectDisabled = isDependent && selectOptions.length === 0;

    const showQuickDates = field.type === 'date' && field.required === true;
    const quickSpan = Math.max(5 - span, 1);

    return (
      <Fragment key={field.field}>
      <Box
        data-search-field={field.field}
        data-search-span={span}
        sx={{ gridColumn, minWidth: 0 }}
      >
        {field.type === 'date' ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
              gap: 1,
              minWidth: 0,
            }}
          >
            {(['from', 'to'] as const).map((endpoint) => {
              const input = getDateValue(value, endpoint);
              const errorKey = `${field.field}.${endpoint}`;
              const error = Boolean(
                requiredErrors[errorKey] ||
                  (dateErrors[errorKey] &&
                    input &&
                    !normalizeDateInput(input)),
              );
              return (
                <DateEditor
                  key={endpoint}
                  variant="outlined"
                  autoFocus={false}
                  selectOnFocus={false}
                  label={`${field.label} ${endpoint === 'from' ? '시작일' : '종료일'}`}
                  required={field.required}
                  value={input}
                  onChange={(next) => updateDateValue(field, endpoint, next)}
                  onBlur={() => updateDateValue(field, endpoint, input, true)}
                  error={error}
                  helperText={
                    requiredErrors[errorKey]
                      ? '필수 입력입니다.'
                      : error
                        ? '올바른 날짜를 입력하세요.'
                        : undefined
                  }
                />
              );
            })}
          </Box>
        ) : field.type === 'month' ? (
          <MonthEditor
            label={field.label}
            required={field.required}
            value={typeof value === 'string' ? value : ''}
            onChange={(next) => {
              setDateErrors((current) => ({ ...current, [field.field]: false }));
              updateValue(field.field, next);
            }}
            error={Boolean(requiredErrors[field.field] || dateErrors[field.field])}
            helperText={
              requiredErrors[field.field]
                ? '필수 입력입니다.'
                : dateErrors[field.field]
                  ? '올바른 월을 입력하세요.'
                  : undefined
            }
          />
        ) : field.type === 'select' && field.multiple ? (
          <FormControl
            size="small"
            fullWidth
            required={field.required}
            error={requiredErrors[field.field]}
          >
            {/* 값이 없어도 "전체"를 보여 주므로 라벨은 항상 위로 올린다(겹침 방지). */}
            <InputLabel
              id={`${field.field}-search-label`}
              required={field.required}
              shrink
            >
              {field.label}
            </InputLabel>
            <Select
              multiple
              notched
              labelId={`${field.field}-search-label`}
              label={field.label}
              value={splitMultiValue(value)}
              onChange={(event) => {
                const next = event.target.value;
                const codes = typeof next === 'string' ? next.split(',') : next;
                updateValue(field.field, codes.filter(Boolean).join(','));
              }}
              renderValue={(selected) => {
                const labels = (selected as string[]).map(
                  (code) => (field.options ?? []).find((option) => String(option.value) === code)?.label ?? code,
                );
                return labels.length ? labels.join(', ') : '전체';
              }}
              displayEmpty
              inputProps={{ 'aria-label': field.label }}
            >
              {(field.options ?? []).map((option) => (
                <MenuItem
                  key={String(option.value)}
                  value={String(option.value)}
                  dense
                >
                  <Checkbox
                    size="small"
                    checked={splitMultiValue(value).includes(String(option.value))}
                    tabIndex={-1}
                    disableRipple
                    sx={{ p: 0.5, mr: 0.5 }}
                  />
                  <ListItemText primary={option.label} />
                </MenuItem>
              ))}
            </Select>
            {requiredErrors[field.field] && (
              <FormHelperText>필수 입력입니다.</FormHelperText>
            )}
          </FormControl>
        ) : field.type === 'select' || field.type === 'checkbox' ? (
          <FormControl
            size="small"
            fullWidth
            required={field.required}
            error={requiredErrors[field.field]}
            disabled={selectDisabled}
          >
            <InputLabel
              id={`${field.field}-search-label`}
              required={field.required}
            >
              {field.label}
            </InputLabel>
            <Select
              labelId={`${field.field}-search-label`}
              label={field.label}
              value={selectValue}
              onChange={(event) => updateValue(field.field, event.target.value)}
              inputProps={{ 'aria-label': field.label }}
            >
              {field.allowEmpty === false ? null : <MenuItem value="">전체</MenuItem>}
              {selectOptions.map((option) => (
                <MenuItem
                  key={String(option.value)}
                  value={String(option.value)}
                >
                  {option.label}
                </MenuItem>
              ))}
            </Select>
            {requiredErrors[field.field] && (
              <FormHelperText>필수 입력입니다.</FormHelperText>
            )}
          </FormControl>
        ) : (
          <PageSearchTextField
            field={field}
            value={value}
            onChange={(nextValue) => updateValue(field.field, nextValue)}
            error={requiredErrors[field.field]}
          />
        )}
      </Box>
      {showQuickDates && (
        <Box
          role="group"
          aria-label={`${field.label} 빠른 날짜 세팅`}
          data-quick-dates={field.field}
          sx={{
            gridColumn: {
              xs: 'span 1',
              sm: 'span 2',
              md: `span ${quickSpan}`,
            },
            minWidth: 0,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            alignContent: 'flex-start',
            gap: 0.75,
            minHeight: 40,
          }}
        >
          {QUICK_DATE_PRESETS.map((preset) => (
            <Button
              key={preset.key}
              size="small"
              variant="outlined"
              onClick={() => void applyQuickDate(field, preset)}
              sx={{ minWidth: 0, px: 1, whiteSpace: 'nowrap' }}
            >
              {preset.label}
            </Button>
          ))}
          {quickDateError && (
            <FormHelperText error sx={{ width: '100%', m: 0 }}>
              서버 날짜를 불러오지 못했습니다.
            </FormHelperText>
          )}
        </Box>
      )}
      </Fragment>
    );
  };

  const searchRenderBlocks = groupSearchFields(detailFields);
  const isDialogMode = mode === 'dialog';
  const activeDetailFilters = detailFields.flatMap((field) => {
    const value = appliedDetailValues[field.field];
    if (value === null || value === undefined) return [];

    if (field.type === 'date') {
      const from = getDateValue(value, 'from').trim();
      const to = getDateValue(value, 'to').trim();
      if (!from && !to) return [];
      return [{ field, value, displayValue: from && to ? `${from} ~ ${to}` : from || to }];
    }

    if (typeof value === 'object') return [];
    const displayValue = String(value).trim();
    if (!displayValue) return [];
    if (field.type === 'select' && field.multiple) {
      const labels = splitMultiValue(value).map(
        (code) => field.options?.find((candidate) => String(candidate.value) === code)?.label ?? code,
      );
      return [{ field, value, displayValue: labels.join(', ') }];
    }
    const option = field.options?.find(
      (candidate) => String(candidate.value) === displayValue,
    );
    return [{
      field,
      value,
      displayValue: field.type === 'month' ? formatMonthValue(displayValue) : (option?.label ?? displayValue),
    }];
  });
  const activeDetailFilterCount =
    activeDetailFilters.length +
    (Number.isFinite(detailExtraActiveFilterCount)
      ? Math.max(0, Math.trunc(detailExtraActiveFilterCount))
      : 0);
  const visibleDetailFilters = activeDetailFilters.filter(
    ({ field }) => !pendingRemovalFields[field.field],
  );

  const removeDetailFilter = (field: PageSearchField) => {
    const currentValue = getFieldValue(draftValues, field, defaultValues);
    if (field.required || isFieldValueEmpty(field, currentValue)) return;

    const { next, cleared } = clearDependentValues(field.field, {
      ...draftValues,
      [field.field]: field.type === 'date' ? { from: '', to: '' } : '',
    });
    quickDateRequestsRef.current.delete(field.field);
    draftValuesRef.current = next;
    setDraftValues(next);
    setPendingRemovalFields((current) => {
      const nextPending = { ...current, [field.field]: true };
      for (const child of cleared) {
        if (!isFieldValueEmpty(child, appliedDetailValues[child.field])) nextPending[child.field] = true;
      }
      return nextPending;
    });
    setDateErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !key.startsWith(`${field.field}.`)),
      ),
    );
    onDetailValuesChange?.(next);
  };

  const handleDefaultSearchKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' && onDefaultSearch) {
      event.preventDefault();
      onDefaultSearch();
    }
  };

  return (
    <Box
      sx={(theme) => ({
        position: 'relative',
        zIndex: detailOpen ? 13 : 1,
        px: isDialogMode ? 0 : 3,
        py: isDialogMode ? 0 : 1.25,
        borderBottom: isDialogMode ? 0 : `1px solid ${theme.palette.divider}`,
        bgcolor:
          isDialogMode
            ? 'transparent'
            : theme.palette.mode === 'dark'
              ? 'rgba(15, 23, 42, 0.72)'
              : 'rgba(148, 163, 184, 0.03)',
        backdropFilter: isDialogMode ? 'none' : 'blur(8px)',
        transition: 'background-color 0.2s ease',
      })}
    >
      {detailOpen && detailFields.length > 0 && (
        // backdrop-filter가 fixed 기준을 부모로 바꾸므로 body로 포탈
        <Portal>
          <Box
            aria-hidden="true"
            data-testid="detail-search-backdrop"
            sx={{
              position: 'fixed',
              inset: 0,
              zIndex: 12,
              bgcolor: 'rgba(15, 23, 42, 0.12)',
            }}
          />
        </Portal>
      )}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          minWidth: 0,
          flexWrap: 'nowrap',
        }}
      >
        {searchField ? (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1.5,
              flex: { xs: '1 1 100%', md: 1 },
              minWidth: 0,
            }}
          >
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'stretch',
                gap: 1.5,
                flex: { xs: '1 1 100%', md: '1 1 auto' },
                minWidth: 0,
                order: 2,
              }}
              onKeyDown={handleDefaultSearchKeyDown}
            >
              {children}
            </Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                flex: isDialogMode ? '1 1 0%' : { xs: '1 1 100%', md: '1 1 220px' },
                maxWidth: isDialogMode ? 'none' : 360,
                minWidth: isDialogMode ? 0 : { xs: '100%', md: 220 },
                order: 1,
                height: 40,
              }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 40,
                  height: 40,
                  flex: '0 0 40px',
                  borderRadius: '4px 0 0 4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  bgcolor: 'primary.main',
                  color: '#fff',
                  border: '1px solid',
                  borderColor: (theme) =>
                    theme.palette.mode === 'dark'
                      ? 'rgba(255, 255, 255, 0.23)'
                      : 'rgba(0, 0, 0, 0.23)',
                  borderRight: 0,
                  boxShadow: '0 8px 16px rgba(59,130,246,0.2)',
                  transition: 'background-color 0.2s ease',
                }}
              >
                <SearchRoundedIcon fontSize="small" />
              </Box>
              <Box
                sx={{
                  flex: 1,
                  minWidth: 0,
                  height: '100%',
                  '& .MuiOutlinedInput-root': {
                    height: '100%',
                    borderRadius: '0 4px 4px 0',
                  },
                }}
                onKeyDown={handleDefaultSearchKeyDown}
              >
                {searchField}
              </Box>
            </Box>
          </Box>
        ) : (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flex: isDialogMode ? '1 1 0%' : { xs: '1 1 100%', md: '1 1 220px' },
              maxWidth: isDialogMode ? 'none' : 360,
              minWidth: isDialogMode ? 0 : { xs: '100%', md: 220 },
              height: 40,
            }}
          >
            <Box
              aria-hidden="true"
              sx={{
                width: 40,
                height: 40,
                flex: '0 0 40px',
                borderRadius: '4px 0 0 4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'primary.main',
                color: '#fff',
                border: '1px solid',
                borderColor: (theme) =>
                  theme.palette.mode === 'dark'
                    ? 'rgba(255, 255, 255, 0.23)'
                    : 'rgba(0, 0, 0, 0.23)',
                borderRight: 0,
                boxShadow: '0 8px 16px rgba(59,130,246,0.2)',
                transition: 'background-color 0.2s ease',
              }}
            >
              <SearchRoundedIcon fontSize="small" />
            </Box>
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'stretch',
                gap: 0,
                flex: 1,
                minWidth: 0,
                height: '100%',
                '& > :first-of-type .MuiOutlinedInput-root': {
                  borderRadius: '0 4px 4px 0',
                },
                '& .MuiOutlinedInput-root': {
                  height: '100%',
                  borderRadius: '0 4px 4px 0',
                },
              }}
              onKeyDown={handleDefaultSearchKeyDown}
            >
              {children}
            </Box>
          </Box>
        )}
        {detailFields.length > 0 && (
          <Badge
            badgeContent={activeDetailFilterCount}
            color="primary"
            invisible={activeDetailFilterCount === 0}
            sx={{ flex: '0 0 auto', ml: 'auto' }}
          >
            <IconButton
              type="button"
              size="small"
              aria-label={detailOpen ? '상세 검색 닫기' : '상세 검색 열기'}
              aria-description={
                activeDetailFilterCount
                  ? `적용된 상세 검색 조건 ${activeDetailFilterCount}개`
                  : undefined
              }
              aria-expanded={detailOpen}
              data-active={activeDetailFilterCount > 0}
              onClick={() => {
                quickDateRequestsRef.current.clear();
                const nextOpen = !detailOpen;
                setDetailOpen(nextOpen);
                onDetailOpenChange?.(nextOpen);
              }}
              sx={{
                flex: '0 0 auto',
                color: activeDetailFilterCount ? 'primary.main' : 'text.secondary',
                border: '1px solid',
                borderColor: activeDetailFilterCount ? 'primary.main' : 'divider',
                bgcolor: activeDetailFilterCount ? 'action.selected' : 'background.paper',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              {detailOpen ? (
                <KeyboardArrowUpRoundedIcon fontSize="small" />
              ) : (
                <KeyboardArrowDownRoundedIcon fontSize="small" />
              )}
            </IconButton>
          </Badge>
        )}
      </Box>

      {detailOpen && detailFields.length > 0 && (
        <Paper
          ref={detailPanelRef}
          role="dialog"
          aria-label="상세 검색"
          elevation={8}
          sx={{
            position: 'absolute',
            zIndex: 2,
            top: '100%',
            left: 0,
            right: 0,
            p: { xs: 2, sm: 2.5 },
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 0,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box
            data-testid="detail-search-fields"
            sx={{
              flex: '0 1 auto',
              minHeight: 0,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              // 스크롤 영역에서 첫 줄의 떠 있는 라벨이 잘리지 않게 위 여백을 확보한다.
              pt: 1,
              mt: -1,
              alignContent: 'start',
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(5, minmax(0, 1fr))',
              },
              gap: 1.5,
            }}
          >
            {searchRenderBlocks.map((block, index) =>
              'group' in block ? (
                <Box
                  key={`${block.group}-${index}`}
                  data-search-group={block.group}
                  sx={{
                    gridColumn: '1 / -1',
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'minmax(0, 1fr)',
                      sm: 'repeat(2, minmax(0, 1fr))',
                      md: 'repeat(5, minmax(0, 1fr))',
                    },
                    gap: 1.5,
                    minWidth: 0,
                  }}
                >
                  {block.fields.map(renderSearchField)}
                </Box>
              ) : (
                renderSearchField(block.field)
              ),
            )}
            {detailExtraContent != null && (
              <Box sx={{ minWidth: 0 }}>{detailExtraContent}</Box>
            )}
          </Box>
          <Divider
            role="separator"
            aria-orientation="horizontal"
            sx={{ my: 2, flexShrink: 0 }}
          />
          <Box
            sx={{
              flexShrink: 0,
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0, 1fr)',
                sm: 'minmax(0, 1fr) auto',
              },
              gridTemplateRows: { xs: 'auto auto auto', sm: 'auto auto' },
              alignItems: 'start',
              columnGap: 1,
              rowGap: 0.5,
              minWidth: 0,
            }}
          >
            {visibleDetailFilters.length > 0 && (
              <Box
                aria-label="적용된 상세 검색 조건"
                sx={{
                  gridColumn: { xs: '1 / -1', sm: 1 },
                  gridRow: { xs: 2, sm: 1 },
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 0.5,
                  minWidth: 0,
                  maxHeight: { xs: 72, sm: 'none' },
                  overflowY: 'auto',
                }}
              >
                {visibleDetailFilters.map(({ field, displayValue }) => (
                  <Box
                    key={field.field}
                    sx={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      minWidth: 0,
                      maxWidth: '100%',
                    }}
                  >
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`${field.label}: ${displayValue}`}
                      sx={{
                        maxWidth: 'min(calc(100% - 24px), 280px)',
                        '& .MuiChip-label': {
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        },
                      }}
                    />
                    <IconButton
                      type="button"
                      size="small"
                      aria-label={`${field.label} 검색 조건 제거`}
                      onClick={() => removeDetailFilter(field)}
                      disabled={
                        detailLoading ||
                        field.required ||
                        isFieldValueEmpty(
                          field,
                          getFieldValue(draftValues, field, defaultValues),
                        )
                      }
                      sx={{ ml: -0.5 }}
                    >
                      <CloseRoundedIcon fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
              </Box>
            )}
            {Object.keys(pendingRemovalFields).length > 0 && (
              <FormHelperText
                role="status"
                sx={{
                  gridColumn: {
                    xs: '1 / -1',
                    sm: visibleDetailFilters.length > 0 ? '1 / -1' : 1,
                  },
                  gridRow: {
                    xs: visibleDetailFilters.length > 0 ? 3 : 2,
                    sm: visibleDetailFilters.length > 0 ? 2 : 1,
                  },
                  minWidth: 0,
                  m: 0,
                }}
              >
                조건 변경 내용은 조회 버튼을 눌러 적용하세요.
              </FormHelperText>
            )}
            <Box
              role="group"
              aria-label="상세 검색 작업"
              sx={{
                gridColumn: { xs: '1 / -1', sm: 2 },
                gridRow: 1,
                display: 'flex',
                justifyContent: 'flex-end',
                justifySelf: 'end',
                gap: 1,
                flex: '0 0 auto',
                flexWrap: 'nowrap',
                whiteSpace: 'nowrap',
              }}
            >
              <Button
                type="button"
                variant="outlined"
                onClick={() => {
                  quickDateRequestsRef.current.clear();
                  draftValuesRef.current = defaultValues;
                  setDraftValues(defaultValues);
                  setDateErrors({});
                  setRequiredErrors({});
                  setPendingRemovalFields({});
                  onDetailValuesChange?.(defaultValues);
                  onDetailReset?.(defaultValues);
                }}
                disabled={detailLoading}
              >
                초기화
              </Button>
              <Button
                type="button"
                variant="contained"
                onClick={searchDetails}
                disabled={detailLoading}
              >
                {isDialogMode ? '검색' : '조회'}
              </Button>
              <Button
                type="button"
                aria-label="검색 닫기"
                onClick={closeDetails}
                disabled={detailLoading}
              >
                닫기
              </Button>
            </Box>
          </Box>
        </Paper>
      )}
    </Box>
  );
}
