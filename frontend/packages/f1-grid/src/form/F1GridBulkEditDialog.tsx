import { useState, type SyntheticEvent } from 'react';
import { Alert, Autocomplete, Button, TextField, Typography } from '@mui/material';
import { CommonDialog } from '../common/CommonDialog.js';
import type { F1GridColumn } from '../types/grid.types.js';
import { GridFormField } from './GridFormField.js';
import { normalizeDateInput } from '../editing/dateInput.js';

type Props<T extends object> = {
  column: F1GridColumn<T>;
  row: T;
  count: number;
  onCancel: () => void;
  onApply: (value: unknown, patch: Partial<T>) => void;
};

export function F1GridBulkEditDialog<T extends object>({ column, row, count, onCancel, onApply }: Props<T>) {
  const [draft, setDraft] = useState<T>(() => ({ ...row }));
  const [patch, setPatch] = useState<Partial<T>>({});
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');
  const [autocompleteText, setAutocompleteText] = useState(() =>
    column.options?.find((option) => Object.is(option.value, row[column.field]))?.label ??
    String(row[column.field] ?? ''),
  );
  const draftColumn = column.type === 'code'
    ? column
    : { ...column, onValueChange: undefined, getValue: undefined };
  const stop = (event: SyntheticEvent) => event.stopPropagation();
  const patchDraft = (changes: Partial<T>) => {
    setDraft((current) => ({ ...current, ...changes }));
    setPatch((current) => ({ ...current, ...changes }));
    setChanged(true);
  };

  return (
    <CommonDialog
      open
      onClose={onCancel}
      title="일괄 입력"
      size="xs"
      dialogProps={{ onKeyDown: stop, onCopy: stop, onPaste: stop, onContextMenu: stop }}
      actions={
        <>
          <Button variant="contained" disabled={column.type === 'code' && !changed} onClick={() => {
            try {
              let value: unknown = draft[column.field];
              if (column.type === 'date') {
                const raw = String(value ?? '');
                const normalized = normalizeDateInput(raw);
                if (raw.trim() && !normalized) throw new Error(`올바른 ${column.headerName}을(를) 입력해 주세요.`);
                value = normalized;
              }
              if (column.type === 'autocomplete' && typeof value === 'string') {
                value = column.options?.find((option) =>
                  option.label === value || String(option.value) === value,
                )?.value ?? value;
              }
              onApply(
                (column.type === 'number' || column.type === 'decimal' || column.type === 'currency') && value === ''
                  ? null
                  : value,
                patch,
              );
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : '일괄 입력에 실패했습니다.');
            }
          }}>적용</Button>
          <Button onClick={onCancel}>취소</Button>
        </>
      }
    >
      <Typography sx={{ mb: 2 }} color="text.secondary">
        선택된 편집 가능 행 {count}건에 적용합니다.
      </Typography>
      {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}
      {column.type === 'autocomplete' ? (
        <Autocomplete
          freeSolo
          options={column.options ?? []}
          value={column.options?.find((option) => Object.is(option.value, draft[column.field])) ?? String(draft[column.field] ?? '')}
          inputValue={autocompleteText}
          getOptionLabel={(option) => typeof option === 'string' ? option : option.label}
          onInputChange={(_event, next, reason) => {
            setAutocompleteText(next);
            if (reason === 'input') patchDraft({ [column.field]: next } as Partial<T>);
          }}
          onChange={(_event, selected) => patchDraft({
            [column.field]: typeof selected === 'string' ? selected : selected?.value ?? '',
          } as Partial<T>)}
          renderInput={(params) => <TextField {...params} label={column.headerName} size="small" />}
        />
      ) : (
        <GridFormField column={draftColumn} row={draft} mode="edit"
          value={draft[column.field]} readOnly={false} onPatch={patchDraft} />
      )}
    </CommonDialog>
  );
}
