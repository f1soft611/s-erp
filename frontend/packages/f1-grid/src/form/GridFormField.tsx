import SearchIcon from '@mui/icons-material/Search';
import { FormDateField } from '../common/FormDateField.js';
import {
  Autocomplete,
  Box,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  TextField,
  Tooltip,
} from '@mui/material';
import type {
  F1GridColumn,
  F1GridFormMode,
  F1GridOption,
} from '../types/grid.types.js';
import {
  isGridCheckboxChecked,
} from '../utils/grid.utils.js';
import { useF1GridNumberDraft } from '../editing/useF1GridNumberDraft.js';
import { UserSelectEditor } from '../editing/UserSelectEditor.js';
import { normalizeF1GridInput } from '../editing/inputFormat.js';
import { useF1GridFormattedInput } from '../editing/useF1GridFormattedInput.js';
import { ImageField } from '../editing/ImageField.js';

export type GridFormFieldProps<T extends object> = {
  column: F1GridColumn<T>;
  row: T;
  mode: F1GridFormMode;
  value: unknown;
  readOnly: boolean;
  disabled?: boolean;
  error?: string;
  onPatch: (patch: Partial<T>) => void;
};

const requiredAsteriskStyle = {
  color: 'error.main',
  fontWeight: 700,
  lineHeight: 1,
  ml: 0.25,
} as const;

const renderRequiredFieldLabel = (label: string, required: boolean) => (
  <>
    {label}
    {required ? (
      <Box component="span" aria-hidden="true" sx={requiredAsteriskStyle}>
        *
      </Box>
    ) : null}
  </>
);

export function GridFormField<T extends object>({
  column,
  row,
  value,
  readOnly,
  disabled = false,
  error,
  onPatch,
}: GridFormFieldProps<T>) {
  const fieldName = String(column.field);
  const helperTextId = `${fieldName}-form-helper-text`;
  const displayedValue =
    column.type === 'user' ||
    (column.form?.multiple && column.type === 'select')
      ? value
      : column.getValue
        ? column.getValue(row)
        : value;
  const isNumber =
    column.type === 'number' ||
    column.type === 'decimal' ||
    column.type === 'currency';
  const numberDraft = useF1GridNumberDraft(
    String(displayedValue ?? ''),
    column.exactDecimal ? undefined : column.decimalPlaces,
  );
  const options = column.options ?? [];
  const isRequired = Boolean(column.required);
  const showRequiredMark = isRequired || Boolean(column.requiredMark);
  const hintOption = column.form?.helperText;
  const hint = typeof hintOption === 'function' ? hintOption(row) : hintOption;
  const helper = error || hint;

  const applyValue = (nextValue: unknown, normalizeString = true) => {
    const normalizedValue =
      normalizeString && typeof nextValue === 'string'
        ? normalizeF1GridInput(
            nextValue,
            column.inputFormat,
            column.sanitizeInput,
          )
        : nextValue;
    onPatch(
      column.onValueChange?.(row, normalizedValue) ??
        ({ [column.field]: normalizedValue } as Partial<T>),
    );
  };

  const { inputRef, handleChange: handleFormattedChange } =
    useF1GridFormattedInput({
      value: String(displayedValue ?? ''),
      inputFormat: column.inputFormat,
      sanitizeInput: column.sanitizeInput,
      onChange: (nextValue) => applyValue(nextValue, false),
    });

  const sharedTextFieldProps = {
    fullWidth: true,
    disabled,
    label: renderRequiredFieldLabel(column.headerName, showRequiredMark),
    margin: 'none' as const,
    required: false,
    error: Boolean(error),
    helperText: helper,
    size: 'small' as const,
    sx: {
      '& .MuiInputBase-root': {
        minHeight: 38,
      },
      '& .MuiInputBase-input': {
        fontSize: '0.93rem',
        paddingBottom: '8.5px',
        paddingTop: '8.5px',
      },
      '& .MuiInputLabel-root': {
        color: 'text.secondary',
        fontSize: '0.82rem',
        fontWeight: 600,
        opacity: 1,
      },
      '& .MuiInputLabel-root.Mui-focused': {
        color: 'primary.main',
      },
      '& .MuiInputLabel-root.Mui-error': {
        color: 'error.main',
      },
      '& .MuiFormHelperText-root': {
        color: 'text.secondary',
        fontSize: '0.75rem',
        marginLeft: 0,
        marginTop: 0.5,
      },
    },
    slotProps: {
      inputLabel: {
        shrink: column.type === 'date' || column.type === 'datetime' || column.type === 'time'
          ? true
          : undefined,
      },
      htmlInput: {
        readOnly,
        'aria-describedby': helper ? helperTextId : undefined,
        'aria-required': isRequired,
      },
      formHelperText: { id: helperTextId },
    },
  };

  if (column.type === 'image') {
    return (
      <FormControl disabled={disabled} error={Boolean(error)}>
        <FormLabel>{renderRequiredFieldLabel(column.headerName, showRequiredMark)}</FormLabel>
        <Box data-f1-grid-form-image sx={{
          ...(disabled || readOnly ? {
            backgroundColor: 'action.disabledBackground',
            borderRadius: 1,
            minHeight: 38,
          } : {}),
        }}>
          <ImageField label={column.headerName} value={displayedValue} disabled={disabled || readOnly} onChange={applyValue}
            shape={column.imageOptions?.shape} fallbackText={column.imageOptions?.fallbackText?.(row)}
            compress={column.imageOptions?.compress} formSize={column.imageOptions?.formSize} helperText={hint} />
        </Box>
        {error ? <FormHelperText>{error}</FormHelperText> : null}
      </FormControl>
    );
  }

  if (column.type === 'checkbox') {
    return (
      <FormControl
        disabled={disabled}
        error={Boolean(error)}
        aria-required={isRequired}
      >
        <FormControlLabel
          label={renderRequiredFieldLabel(column.headerName, showRequiredMark)}
          disabled={disabled}
          sx={{
            alignItems: 'center',
            marginLeft: -0.5,
            marginRight: 0,
            minHeight: 38,
            my: 0,
            ...(disabled || readOnly ? {
              backgroundColor: 'action.disabledBackground',
              borderRadius: 1,
            } : {}),
          }}
          control={
            <Checkbox
              checked={isGridCheckboxChecked(displayedValue)}
              disabled={disabled}
              size="small"
              slotProps={{
                input: {
                  readOnly,
                  'aria-describedby': error ? helperTextId : undefined,
                  'aria-invalid': Boolean(error),
                  'aria-required': isRequired,
                },
              }}
              onChange={(event) => {
                if (!readOnly && !disabled) applyValue(event.target.checked);
              }}
            />
          }
        />
        {helper ? <FormHelperText id={helperTextId}>{helper}</FormHelperText> : null}
      </FormControl>
    );
  }

  if (column.type === 'select') {
    const multiple = Boolean(column.form?.multiple);
    const selectValue = multiple
      ? Array.isArray(displayedValue)
        ? displayedValue.map(String)
        : []
      : String(displayedValue ?? '');

    return (
      <TextField
        {...sharedTextFieldProps}
        select
        value={selectValue}
        slotProps={{
          ...sharedTextFieldProps.slotProps,
          select: { multiple, readOnly },
        }}
        onChange={(event) => {
          if (multiple) {
            const selectedValues = Array.isArray(event.target.value)
              ? event.target.value.map(String)
              : String(event.target.value).split(',');
            const values = selectedValues.map(
              (selectedValue) =>
                options.find((option) => String(option.value) === selectedValue)
                  ?.value ?? selectedValue,
            );
            applyValue(values);
            return;
          }
          const option = options.find(
            (candidate) => String(candidate.value) === event.target.value,
          );
          applyValue(option?.value ?? event.target.value);
        }}
      >
        {options.map((option) => (
          <MenuItem key={String(option.value)} value={String(option.value)}>
            {option.label}
          </MenuItem>
        ))}
      </TextField>
    );
  }

  if (column.type === 'user') {
    const multiple = Boolean(column.form?.multiple);
    const userValue = multiple
      ? Array.isArray(displayedValue)
        ? (displayedValue as Array<string | number>)
        : []
      : typeof displayedValue === 'string' || typeof displayedValue === 'number'
        ? displayedValue
        : null;

    return (
      <UserSelectEditor
        value={userValue}
        options={column.userOptions ?? []}
        multiple={multiple}
        label={column.headerName}
        readOnly={readOnly}
        disabled={disabled}
        required={isRequired}
        error={Boolean(error)}
        helperText={error}
        onChange={applyValue}
      />
    );
  }

  if (column.type === 'autocomplete') {
    const selectedOption = options.find((option) =>
      Object.is(option.value, displayedValue),
    );

    return (
      <Autocomplete
        fullWidth
        disabled={disabled}
        readOnly={readOnly}
        size="small"
        options={options}
        value={selectedOption ?? null}
        getOptionLabel={(option) => option.label}
        isOptionEqualToValue={(option, selected) =>
          Object.is(option.value, selected.value)
        }
        onChange={(_event, option: F1GridOption | null) =>
          applyValue(option?.value ?? '')
        }
        renderInput={(params) => (
          <TextField
            {...params}
            fullWidth
            disabled={disabled}
            label={renderRequiredFieldLabel(column.headerName, showRequiredMark)}
            margin="none"
            size="small"
            required={false}
            error={Boolean(error)}
            helperText={helper}
            sx={{
              '& .MuiInputBase-root': { minHeight: 38 },
              '& .MuiInputBase-input': { fontSize: '0.93rem' },
              '& .MuiInputLabel-root': {
                color: 'text.secondary',
                fontSize: '0.82rem',
                fontWeight: 600,
                opacity: 1,
              },
              '& .MuiInputLabel-root.Mui-focused': { color: 'primary.main' },
            }}
            slotProps={{
              ...params.slotProps,
              htmlInput: {
                ...params.slotProps.htmlInput,
                readOnly,
                'aria-describedby': error ? helperTextId : undefined,
                'aria-required': isRequired,
              },
              formHelperText: { id: helperTextId },
            }}
          />
        )}
      />
    );
  }

  if (column.type === 'code') {
    const openCodePicker = () => {
      const mergedPatch: Partial<T> = {};
      let opening = true;
      const returnedPatch = column.onOpenCodePicker?.(row, (patch) => {
        if (opening) Object.assign(mergedPatch, patch);
        else onPatch(patch);
      });
      opening = false;
      if (returnedPatch) Object.assign(mergedPatch, returnedPatch);
      if (Object.keys(mergedPatch).length > 0) onPatch(mergedPatch);
    };

    return (
      <TextField
        {...sharedTextFieldProps}
        value={String(displayedValue ?? '')}
        slotProps={{
          ...sharedTextFieldProps.slotProps,
          htmlInput: {
            ...sharedTextFieldProps.slotProps.htmlInput,
            readOnly: true,
          },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <Tooltip title={`${column.headerName} 선택`}>
                  <span>
                    <IconButton
                      aria-label={`${column.headerName} 선택`}
                      disabled={readOnly || disabled || !column.onOpenCodePicker}
                      edge="end"
                      onClick={openCodePicker}
                      size="small"
                      sx={{ p: 0.75 }}
                    >
                      <SearchIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              </InputAdornment>
            ),
          },
        }}
      />
    );
  }

  if (column.type === 'date') {
    // 브라우저 기본 날짜 입력 대신 프로젝트 공통 한국어 달력(DateEditor)을 쓴다. 표시는 YYYY-MM-DD 문자열이다.
    return (
      <FormDateField
        label={column.headerName}
        required={showRequiredMark}
        disabled={disabled || readOnly}
        value={displayedValue == null ? '' : String(displayedValue)}
        onChange={(nextValue) => applyValue(nextValue, false)}
        error={error}
      />
    );
  }

  const inputType = isNumber
    ? 'number'
    : column.type === 'datetime'
      ? 'datetime-local'
      : column.type === 'time'
        ? column.type
        : column.form?.inputType === 'password'
          ? 'password'
          : 'text';
  const normalizedDisplayValue =
    isNumber && displayedValue !== null && displayedValue !== undefined
      ? numberDraft.displayedValue
      : displayedValue;

  return (
    <TextField
      {...sharedTextFieldProps}
      type={inputType}
      multiline={column.type === 'textarea'}
      minRows={column.type === 'textarea' ? 3 : undefined}
      inputRef={inputRef}
      onBlur={isNumber ? numberDraft.clearDraft : undefined}
      value={
        normalizedDisplayValue == null ? '' : String(normalizedDisplayValue)
      }
      onChange={(event) => {
        if (!isNumber) {
          handleFormattedChange(event);
          return;
        }
        const nextTextValue = numberDraft.normalizeInput(event.target.value);
        const nextValue =
          isNumber && !column.exactDecimal && nextTextValue !== ''
            ? Number(nextTextValue)
            : nextTextValue;
        applyValue(nextValue);
      }}
    />
  );
}
