import { useState, type FormEvent } from 'react';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import FilterListOutlined from '@mui/icons-material/FilterListOutlined';
import { Box, Button, Checkbox, Chip, IconButton, ListItemText, MenuItem, Popover, Stack, TextField } from '@mui/material';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { normalizeFormDate } from '../../../../../shared/components/formDateUtils';
import type { PageSearchField, PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';

export type SheetFilter = { keyword: string; values: Record<string, PageSearchFieldValue> };

type Props = {
  fields: PageSearchField[];
  applied: SheetFilter;
  defaults: Record<string, PageSearchFieldValue>;
  onApply: (filter: SheetFilter) => void;
};

const rangeOf = (value: PageSearchFieldValue | undefined) => {
  const range = value && typeof value === 'object' ? value : {};
  return { from: range.from ?? '', to: range.to ?? '' };
};
const textOf = (value: PageSearchFieldValue | undefined) =>
  value === undefined || value === null || typeof value === 'object' ? '' : String(value);

/** 값을 사람이 읽는 말로. 비어 있으면 빈 글자다. */
function describe(field: PageSearchField, value: PageSearchFieldValue | undefined) {
  if (field.type === 'date') {
    const { from, to } = rangeOf(value);
    return from || to ? `${from || '처음'} ~ ${to || '오늘'}` : '';
  }
  const text = textOf(value).trim();
  if (!text || !field.options) return text;
  return text.split(',').map((code) => field.options?.find((option) => String(option.value) === code)?.label ?? code).join(', ');
}

/** 표 보기의 필터. 다른 보기와 같은 아이콘이고, 조건은 서버에서 찾는다. */
export function SheetFilterMenu({ fields, applied, defaults, onApply }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [draft, setDraft] = useState(applied);
  const setValue = (key: string, value: PageSearchFieldValue) =>
    setDraft((current) => ({ ...current, values: { ...current.values, [key]: value } }));
  // 등록일은 늘 범위를 정해 조회한다.
  const period = rangeOf(draft.values.created);
  const periodMissing = !normalizeFormDate(period.from).date || !normalizeFormDate(period.to).date;

  const apply = (filter: SheetFilter) => {
    setAnchor(null);
    onApply(filter);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (periodMissing) return;
    // 줄여 적은 날짜(Enter로 바로 조회)는 YYYY-MM-DD로 맞춰 보낸다.
    const values = { ...draft.values };
    fields.filter((field) => field.type === 'date').forEach((field) => {
      const { from, to } = rangeOf(values[field.field]);
      values[field.field] = { from: normalizeFormDate(from).date, to: normalizeFormDate(to).date };
    });
    apply({ ...draft, values });
  };

  const keyword = applied.keyword.trim();
  const chips = [
    ...(keyword
      ? [{ key: 'keyword', label: `검색: ${keyword}`, deleteLabel: '검색어 필터 해제', clear: () => apply({ ...applied, keyword: '' }) }]
      : []),
    ...fields.flatMap((field) => {
      const shown = describe(field, applied.values[field.field]);
      if (!shown) return [];
      return [{
        key: field.field,
        label: `${field.label} ${shown}`,
        deleteLabel: `${field.label} 필터 해제`,
        // 등록일은 지울 수 없다.
        clear: field.required
          ? undefined
          : () => apply({ ...applied, values: { ...applied.values, [field.field]: field.type === 'date' ? { from: '', to: '' } : '' } }),
      }];
    }),
  ];
  const active = keyword !== '' || chips.some((chip) => chip.clear);

  const renderField = (field: PageSearchField) => {
    const common = { size: 'small' as const, margin: 'none' as const, fullWidth: true };
    if (field.type === 'date') {
      const range = rangeOf(draft.values[field.field]);
      return (
        <Stack key={field.field} direction="row" spacing={1}>
          {(['from', 'to'] as const).map((end) => (
            <FormDateField
              key={end}
              label={`${field.label} ${end === 'from' ? '시작' : '끝'}`}
              required={Boolean(field.required)}
              value={range[end]}
              onChange={(next) => setValue(field.field, { ...range, [end]: next })}
            />
          ))}
        </Stack>
      );
    }
    if (field.type === 'select') {
      const chosen = textOf(draft.values[field.field]);
      return (
        <TextField
          {...common}
          key={field.field}
          select
          label={field.label}
          value={chosen ? chosen.split(',') : []}
          onChange={(event) => {
            const next: unknown = event.target.value;
            setValue(field.field, Array.isArray(next) ? next.join(',') : String(next));
          }}
          slotProps={{
            select: {
              multiple: true,
              renderValue: (selected) => describe(field, Array.isArray(selected) ? selected.join(',') : ''),
            },
          }}
        >
          {(field.options ?? []).map((option) => (
            <MenuItem dense key={String(option.value)} value={String(option.value)}>
              <Checkbox size="small" checked={chosen.split(',').includes(String(option.value))} />
              <ListItemText primary={option.label} />
            </MenuItem>
          ))}
        </TextField>
      );
    }
    return (
      <TextField
        {...common}
        key={field.field}
        label={field.label}
        value={textOf(draft.values[field.field])}
        onChange={(event) => setValue(field.field, event.target.value)}
        slotProps={{ htmlInput: field.type === 'decimal' ? { inputMode: 'decimal' } : {} }}
      />
    );
  };

  return (
    <Stack direction="row" spacing={0.5} useFlexGap sx={{ minWidth: 0, flexWrap: 'wrap', alignItems: 'center' }}>
      <IconButton
        size="small"
        aria-label="글 필터"
        title="필터"
        color={active ? 'primary' : 'default'}
        onClick={(event) => {
          setDraft(applied);
          setAnchor(event.currentTarget);
        }}
      >
        <FilterListOutlined fontSize="small" />
      </IconButton>
      <Popover open={anchor !== null} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
        <Box component="form" noValidate aria-label="표 필터" onSubmit={submit} sx={{ p: 1.5, width: 320, maxWidth: 'calc(100vw - 32px)' }}>
          <Stack spacing={1.5}>
            <TextField
              size="small"
              margin="none"
              fullWidth
              autoFocus
              placeholder="제목·항목 검색"
              value={draft.keyword}
              onChange={(event) => setDraft({ ...draft, keyword: event.target.value })}
              slotProps={{ htmlInput: { 'aria-label': '표 검색어' } }}
            />
            {fields.map(renderField)}
          </Stack>
          {periodMissing ? (
            <Box role="alert" sx={{ mt: 0.5, typography: 'caption', color: 'error.main' }}>등록일의 시작과 끝을 모두 넣어 주세요.</Box>
          ) : null}
          <Stack direction="row" spacing={1} sx={{ mt: 1.5, justifyContent: 'flex-end' }}>
            <Button size="small" onClick={() => apply({ keyword: '', values: defaults })}>초기화</Button>
            <Button size="small" type="submit" variant="contained" disabled={periodMissing}>조회</Button>
          </Stack>
        </Box>
      </Popover>
      {chips.map((chip) => (
        <Chip
          key={chip.key}
          size="small"
          label={chip.label}
          {...(chip.clear
            ? { onDelete: chip.clear, deleteIcon: <CloseOutlinedIcon data-testid={`filter-delete-icon-${chip.key}`} fontSize="small" aria-label={chip.deleteLabel} /> }
            : {})}
          sx={{ maxWidth: '100%', minWidth: 0 }}
        />
      ))}
    </Stack>
  );
}
