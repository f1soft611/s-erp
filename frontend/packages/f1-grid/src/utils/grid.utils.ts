import dayjs from 'dayjs';
import type {
  F1GridColumn,
  F1GridPinSide,
  F1GridRoundingMode,
  F1GridRowId,
  F1GridTrailingZeros,
} from '../types/grid.types.js';

export function getStateKey(rowId: F1GridRowId): string {
  return String(rowId);
}

/** 대소문자를 무시하고 검색어와 일치하는 구간으로 텍스트를 나눈다. 정규식을 쓰지 않아 대량 셀에서도 가볍다. */
export function splitByHighlight(
  text: string,
  keyword: string,
): Array<{ text: string; match: boolean }> {
  if (!keyword || !text) return [{ text, match: false }];
  const haystack = text.toLowerCase();
  const needle = keyword.toLowerCase();
  // 소문자 변환 시 길이가 달라지는 문자는 위치가 어긋나므로 강조하지 않는다.
  if (haystack.length !== text.length || !haystack.includes(needle)) {
    return [{ text, match: false }];
  }
  const parts: Array<{ text: string; match: boolean }> = [];
  let cursor = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    if (index > cursor) parts.push({ text: text.slice(cursor, index), match: false });
    parts.push({ text: text.slice(index, index + needle.length), match: true });
    cursor = index + needle.length;
    index = haystack.indexOf(needle, cursor);
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}

export function hasGridRowId<T extends object>(
  rows: T[],
  rowKey: keyof T,
  rowId: F1GridRowId,
): boolean {
  return rows.some((row) => row[rowKey] === rowId);
}

export function getGridRowId<T extends object>(
  row: T,
  rowKey: keyof T,
): F1GridRowId {
  const rowId = row[rowKey];

  if (typeof rowId !== 'string' && typeof rowId !== 'number') {
    throw new Error('F1Grid rowKey must reference a string or number value.');
  }

  return rowId;
}

export function isCellEditable<T extends object>(
  column: F1GridColumn<T>,
  row: T,
): boolean {
  if (column.type === 'rownumber') return false;
  if (column.type === 'checkbox' && column.editable === undefined) {
    return true;
  }
  if (column.editable === undefined) return false;
  return typeof column.editable === 'function'
    ? column.editable(row)
    : Boolean(column.editable);
}

export function isGridCheckboxChecked(value: unknown): boolean {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === '') return false;
    return ['true', 'y', 'yes', '1', 'on'].includes(normalized);
  }

  if (typeof value === 'number') {
    return value !== 0;
  }

  return Boolean(value);
}

export function normalizeGridNumberInput(
  rawValue: string,
  decimalPlaces?: number,
): string {
  if (rawValue === '') return '';
  if (
    decimalPlaces === undefined ||
    !Number.isInteger(decimalPlaces) ||
    decimalPlaces < 0
  ) {
    return rawValue;
  }

  const trimComma = rawValue.replace(/,/g, '');
  if (trimComma === '') return '';

  const sign = trimComma.startsWith('-')
    ? '-'
    : trimComma.startsWith('+')
      ? '+'
      : '';
  const unsigned = sign ? trimComma.slice(1) : trimComma;

  if (decimalPlaces === 0) {
    const digits = unsigned.split('.')[0].replace(/[^\d]/g, '');
    return digits ? `${sign}${digits}` : sign;
  }

  if (unsigned === '.' || unsigned === '-.' || unsigned === '+.') {
    return `${sign}.`;
  }

  const hasDecimalPoint = unsigned.includes('.');
  const [integerPart, fractionPart = ''] = unsigned.split('.');
  const sanitizedInteger = integerPart.replace(/[^\d]/g, '');
  const sanitizedFraction = fractionPart
    .replace(/[^\d]/g, '')
    .slice(0, decimalPlaces);

  if (sanitizedInteger === '' && sanitizedFraction === '' && !hasDecimalPoint) {
    return sign || '';
  }

  if (hasDecimalPoint && sanitizedFraction === '') {
    return `${sign}${sanitizedInteger}.`;
  }

  if (sanitizedInteger === '' && sanitizedFraction !== '') {
    return `${sign}.${sanitizedFraction}`;
  }

  return `${sign}${sanitizedInteger}${sanitizedFraction ? `.${sanitizedFraction}` : ''}`;
}

export function getGridColumnTrack<T extends object>(
  column: F1GridColumn<T>,
  resizedWidth?: number,
  pinned = false,
): string {
  if (resizedWidth !== undefined) return `${resizedWidth}px`;
  if (pinned) return `${column.width ?? 140}px`;
  if (column.flex !== undefined && column.flex > 0) {
    return `minmax(${column.width ?? 0}px, ${column.flex}fr)`;
  }
  return `${column.width ?? 140}px`;
}

function formatGridTrackWidth(width: number): string {
  const roundedWidth = Math.round(width * 1000) / 1000;
  return `${roundedWidth}px`;
}

export function getGridColumnTracks<T extends object>(
  columns: F1GridColumn<T>[],
  columnWidths: Record<string, number>,
  pinnedFields: Map<string, F1GridPinSide>,
  containerWidth: number,
  checkboxWidth = 44,
): string {
  const baseWidths = columns.map((column) => {
    const field = String(column.field);
    const resizedWidth = columnWidths[field];
    const pinned = pinnedFields.has(field);
    return resizedWidth ?? column.width ?? (pinned || !column.flex ? 140 : 0);
  });
  const flexTotal = columns.reduce((total, column) => {
    const field = String(column.field);
    const resized = columnWidths[field] !== undefined;
    const pinned = pinnedFields.has(field);
    return !resized && !pinned && column.flex && column.flex > 0
      ? total + column.flex
      : total;
  }, 0);
  const minimumWidth = baseWidths.reduce((total, width) => total + width, 0);
  const availableWidth = Math.max(0, containerWidth - checkboxWidth);
  const remainingWidth = Math.max(0, availableWidth - minimumWidth);

  const tracks = columns.map((column, index) => {
    const field = String(column.field);
    const canFlex =
      columnWidths[field] === undefined &&
      !pinnedFields.has(field) &&
      Boolean(column.flex && column.flex > 0);
    const width = canFlex
      ? baseWidths[index] + (remainingWidth * (column.flex ?? 0)) / flexTotal
      : baseWidths[index];
    return formatGridTrackWidth(width);
  });

  return `${checkboxWidth > 0 ? `${checkboxWidth}px ` : ''}${tracks.join(' ')}`;
}

export function roundGridNumber(
  value: number,
  places: number,
  mode: F1GridRoundingMode = 'HALF_UP',
): number {
  if (!Number.isFinite(value)) return value;
  const [originalCoefficient, originalExponent] = Math.abs(value).toString().split('e');
  const originalFractionLength = (originalCoefficient.split('.')[1] ?? '').length - Number(originalExponent ?? 0);
  const approximate = Number(value.toPrecision(15));
  const clean = originalFractionLength > 12 && Math.abs(value - approximate) <= Math.abs(value) * Number.EPSILON
    ? approximate
    : value;
  const [coefficient, exponentText] = Math.abs(clean).toString().split('e');
  const [integer, fraction = ''] = coefficient.split('.');
  const digits = BigInt(integer + fraction);
  const shift = (exponentText ? Number(exponentText) : 0) - fraction.length + places;
  let rounded: bigint;
  if (shift >= 0) {
    rounded = digits * 10n ** BigInt(shift);
  } else {
    const divisor = 10n ** BigInt(-shift);
    const remainder = digits % divisor;
    rounded = digits / divisor;
    if ((mode === 'UP' && remainder > 0n) || (mode === 'HALF_UP' && remainder * 2n >= divisor)) rounded += 1n;
  }
  const result = Number(`${clean < 0 ? '-' : ''}${rounded}e${-places}`);
  return result === 0 ? 0 : result;
}

function formatNumericValue(
  value: unknown,
  options?: {
    type?: F1GridColumn<object>['type'];
    format?: F1GridColumn<object>['format'];
    decimalPlaces?: number;
    trailingZeros?: F1GridTrailingZeros;
    rounding?: F1GridRoundingMode;
  },
): string {
  let numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return String(value ?? '');
  }

  const decimalPlaces =
    options?.decimalPlaces !== undefined &&
    Number.isInteger(options.decimalPlaces)
      ? Math.max(0, options.decimalPlaces)
      : undefined;
  const minDigits = options?.trailingZeros === 'AUTO' ? 0 : decimalPlaces;

  if (options?.rounding) {
    numericValue = roundGridNumber(
      numericValue,
      decimalPlaces ?? 5,
      options.rounding,
    );
  }

  const resolvedFormat = options?.format ?? options?.type;

  if (resolvedFormat === 'currency' && options?.format === 'currency') {
    return new Intl.NumberFormat('ko-KR', {
      style: 'currency',
      currency: 'KRW',
      maximumFractionDigits: decimalPlaces ?? 0,
      minimumFractionDigits: minDigits ?? 0,
    }).format(numericValue);
  }

  return new Intl.NumberFormat('ko-KR', {
    minimumFractionDigits: minDigits ?? 0,
    maximumFractionDigits: decimalPlaces ?? 5,
  }).format(numericValue);
}

function formatExactNumericValue<T extends object>(column: F1GridColumn<T>, value: unknown, editable: boolean): string {
  const text = String(value ?? '');
  const match = text.match(/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/);
  if (!match || text.length > 256) return text;
  const integer = match[2] ?? '0';
  const fraction = match[3] ?? match[4] ?? '';
  const places = Number.isInteger(column.decimalPlaces)
    ? Math.max(0, Math.min(column.decimalPlaces!, 100))
    : 5;
  if (editable && fraction.replace(/0+$/, '').length > places) return text;
  const units = BigInt(integer + fraction) * 10n ** BigInt(Math.max(0, places - fraction.length));
  const divisor = fraction.length > places ? 10n ** BigInt(fraction.length - places) : 1n;
  let adjusted = units / divisor;
  const remainder = units % divisor;
  if ((column.rounding === 'UP' && remainder > 0n) ||
      ((column.rounding ?? 'HALF_UP') === 'HALF_UP' && remainder * 2n >= divisor)) adjusted += 1n;
  const sign = match[1] === '-' && adjusted !== 0n ? '-' : '';
  const digits = adjusted.toString().padStart(places + 1, '0');
  const whole = (places ? digits.slice(0, -places) : digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  let tail = places ? digits.slice(-places) : '';
  if (column.trailingZeros === 'AUTO' || column.decimalPlaces === undefined) tail = tail.replace(/0+$/, '');
  const currency = column.format === 'currency' ? '₩' : '';
  return `${sign}${currency}${whole}${tail ? `.${tail}` : ''}`;
}

/** 정밀 소수 셀의 편집 시작 문자열. 값이 바뀌지 않는 범위에서 셀 표시와 같은 자릿수로 맞춘다. */
export function getExactEditValue<T extends object>(column: F1GridColumn<T>, value: unknown): string {
  const text = String(value ?? '');
  if (!column.exactDecimal || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return text;
  return formatExactNumericValue(column, text, true).replace(/[,₩]/g, '');
}

export function getGridDateValue(value: unknown): Date | undefined {
  if (value instanceof Date) {
    if (!dayjs(value).isValid()) return undefined;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value !== 'string') return undefined;

  const match = value.match(/^(\d{4})-?(\d{2})-?(\d{2})(?:$|[T ])/);
  if (!match) return undefined;
  const dateText = `${match[1]}-${match[2]}-${match[3]}`;
  const parsed = dayjs(dateText);
  if (!parsed.isValid() || parsed.format('YYYY-MM-DD') !== dateText) {
    return undefined;
  }
  return new Date(parsed.year(), parsed.month(), parsed.date());
}

function formatDateValue(value: unknown, format = 'yyyy-mm-dd'): string {
  const rawValue = String(value ?? '');
  if (rawValue === '') return '';

  const dateValue = getGridDateValue(value);
  if (!dateValue) return rawValue;
  const parsed = dayjs(dateValue);

  const tokens: Record<string, string> = {
    yyyy: parsed.format('YYYY'),
    yy: parsed.format('YY'),
    mm: parsed.format('MM'),
    m: parsed.format('M'),
    dd: parsed.format('DD'),
    d: parsed.format('D'),
  };
  return (format || 'yyyy-mm-dd').replace(
    /\[([^\]]*)\]|yyyy|YYYY|yy|YY|mm|MM|dd|DD|m|M|d|D/g,
    (token: string, literal: string | undefined) =>
      literal ?? tokens[token.toLowerCase()],
  );
}

export function getCellDisplayValue<T extends object>(
  column: F1GridColumn<T>,
  value: unknown,
  editable = Boolean(column.editable),
): string {
  if (column.type === 'date') {
    return formatDateValue(value, column.format);
  }

  if (column.type === 'user') {
    const selectedValues = Array.isArray(value) ? value : [value];
    return selectedValues
      .filter(
        (selected): selected is string | number =>
          typeof selected === 'string' || typeof selected === 'number',
      )
      .map(
        (selected) =>
          column.userOptions?.find(
            (option) => String(option.value) === String(selected),
          )?.label ?? String(selected),
      )
      .join(', ');
  }

  if (column.type === 'select' || column.type === 'autocomplete') {
    return (
      column.options?.find((option) => Object.is(option.value, value))?.label ??
      String(value ?? '')
    );
  }

  if (
    column.type === 'number' ||
    column.type === 'decimal' ||
    column.type === 'currency'
  ) {
    if (column.exactDecimal && value !== null && value !== undefined && value !== '') {
      return formatExactNumericValue(column, value, editable);
    }
    return formatNumericValue(value, {
      type: column.type,
      format: column.format,
      decimalPlaces: column.decimalPlaces,
      trailingZeros: column.trailingZeros,
      rounding: column.rounding,
    });
  }

  return String(value ?? '');
}

const GRID_CELL_FONT = '400 13px "Roboto", "Helvetica", "Arial", sans-serif';
const AUTO_FIT_CELL_PADDING = 32;
const AUTO_FIT_HEADER_CHECKBOX_WIDTH = 26;

let measureContext: CanvasRenderingContext2D | null | undefined;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureContext !== undefined) return measureContext;
  measureContext =
    typeof document === 'undefined'
      ? null
      : (document.createElement('canvas').getContext('2d') ?? null);
  return measureContext;
}

function measureTextWidth(text: string): number {
  const context = getMeasureContext();
  if (!context) return text.length * 7;
  context.font = GRID_CELL_FONT;
  return context.measureText(text).width;
}

export function getAutoFitColumnWidth<T extends object>(
  column: F1GridColumn<T>,
  rows: T[],
  options: { minWidth: number },
): number {
  const headerWidth =
    measureTextWidth(column.headerName) +
    (column.type === 'checkbox' && column.headerCheckbox
      ? AUTO_FIT_HEADER_CHECKBOX_WIDTH
      : 0);
  // 순번 컬럼은 필드값이 아니라 행 번호(1..N)를 표시하므로 가장 긴 번호로 측정한다.
  // 이미지 컬럼의 값은 데이터 URL/경로 문자열이라 글자 폭으로 재면 폭이 수만 px로 커진다. 헤더 폭 기준으로만 맞춘다.
  const contentWidth = column.type === 'image'
    ? 0
    : column.type === 'rownumber'
    ? measureTextWidth(String(rows.length))
    : rows.reduce((widest, row) => {
    const rawValue = column.getValue?.(row) ?? row[column.field];
    const displayValue = getCellDisplayValue(column, rawValue as T[keyof T], isCellEditable(column, row));
    return Math.max(widest, measureTextWidth(displayValue));
  }, 0);

  const measuredWidth =
    Math.max(headerWidth, contentWidth) + AUTO_FIT_CELL_PADDING;
  const imageFloor = column.type === 'image' ? (column.width ?? 0) : 0;
  const clampedWidth = Math.max(options.minWidth, measuredWidth, imageFloor);

  return column.maxWidth !== undefined
    ? Math.min(column.maxWidth, clampedWidth)
    : clampedWidth;
}
