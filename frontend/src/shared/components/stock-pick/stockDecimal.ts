// 재고 수량(문자열)을 부동소수 없이 비교·가감하는 내부 도우미. BigInt 스케일 정수로 계산한다.
import type { GridDecimalRule } from '../../services/gridDecimalPolicy.service';

/**
 * 재고관리 소수점 정책(GRID_DECIMAL_STOCK)을 얻지 못했을 때의 기본값. 정책 사양의 값과 같다
 * (최대 6자리 = 재고 수량 컬럼 numeric(19,6), 반올림 HALF_UP, 소수가 있을 때만 표시).
 */
export const DEFAULT_STOCK_DECIMAL_RULE: GridDecimalRule = { places: 6, trailingZeros: 'AUTO', rounding: 'HALF_UP' };

export type StockDecimal = { digits: bigint; scale: number };

const PATTERN = /^(\d+)(?:\.(\d*))?$|^\.(\d+)$/;

export function parseStockDecimal(value: string | null | undefined): StockDecimal | undefined {
  const text = String(value ?? '').trim();
  const match = PATTERN.exec(text);
  if (!match || text.length > 64) return undefined;
  const fraction = match[2] ?? match[3] ?? '';
  return { digits: BigInt((match[1] ?? '0') + fraction), scale: fraction.length };
}

function align(left: StockDecimal, right: StockDecimal): [bigint, bigint, number] {
  const scale = Math.max(left.scale, right.scale);
  return [
    left.digits * 10n ** BigInt(scale - left.scale),
    right.digits * 10n ** BigInt(scale - right.scale),
    scale,
  ];
}

function format(units: bigint, scale: number): string {
  const negative = units < 0n;
  const text = (negative ? -units : units).toString().padStart(scale + 1, '0');
  let result = scale ? `${text.slice(0, -scale)}.${text.slice(-scale)}` : text;
  if (scale) result = result.replace(/\.?0+$/, '');
  return `${negative ? '-' : ''}${result}`;
}

/** left와 right를 비교해 -1/0/1. 해석할 수 없으면 undefined. */
export function compareStockQty(left: string, right: string): number | undefined {
  const a = parseStockDecimal(left);
  const b = parseStockDecimal(right);
  if (!a || !b) return undefined;
  const [x, y] = align(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

export function addStockQty(left: string, right: string): string {
  const [x, y, scale] = align(parseStockDecimal(left) ?? { digits: 0n, scale: 0 }, parseStockDecimal(right) ?? { digits: 0n, scale: 0 });
  return format(x + y, scale);
}

/** left - right. 음수가 될 수 있다. */
export function subtractStockQty(left: string, right: string): string {
  const [x, y, scale] = align(parseStockDecimal(left) ?? { digits: 0n, scale: 0 }, parseStockDecimal(right) ?? { digits: 0n, scale: 0 });
  return format(x - y, scale);
}

export function sumStockQty(values: string[]): string {
  return values.reduce((total, value) => addStockQty(total, value), '0');
}

/** places 자리로 반올림한 정수 단위(BigInt). 남는 자리가 없으면 그대로다. */
function roundUnits(value: StockDecimal, places: number, rounding: GridDecimalRule['rounding']): bigint {
  if (value.scale <= places) return value.digits * 10n ** BigInt(places - value.scale);
  const divisor = 10n ** BigInt(value.scale - places);
  const quotient = value.digits / divisor;
  const remainder = value.digits % divisor;
  if (rounding === 'DOWN' || remainder === 0n) return quotient;
  if (rounding === 'UP') return quotient + 1n;
  return remainder * 2n >= divisor ? quotient + 1n : quotient;
}

/** 끝자리 0을 뺀 실제 소수 자릿수. */
function significantScale(value: StockDecimal): number {
  let { digits, scale } = value;
  while (scale > 0 && digits % 10n === 0n) { digits /= 10n; scale -= 1; }
  return scale;
}

/**
 * 화면 표시용 재고 수량. 재고관리 소수점 정책(places·rounding·trailingZeros)으로 포맷한다.
 * AUTO면 소수가 있을 때만("70.000000" → "70", "1.500000" → "1.5"), FIXED면 places 자리까지 0을 채운다.
 * 정수부에는 천 단위 구분 기호(,)를 넣는다. `exact`이면 반올림과 구분 기호 없이 정확한 값을 그대로 둔다(입력칸 값처럼).
 * 비교·합산과 서버로 보내는 수량에는 쓰지 않는다(표시 전용). 해석할 수 없는 값은 비었으면 '-', 아니면 그대로 둔다.
 */
export function formatStockQty(
  value: string | null | undefined,
  rule: GridDecimalRule = DEFAULT_STOCK_DECIMAL_RULE,
  options: { exact?: boolean } = {},
): string {
  const text = String(value ?? '').trim();
  if (text === '') return '-';
  const negative = text.startsWith('-');
  const parsed = parseStockDecimal(negative ? text.slice(1) : text);
  if (!parsed) return text;
  const places = options.exact ? Math.max(rule.places, significantScale(parsed)) : rule.places;
  const units = roundUnits(parsed, places, rule.rounding);
  let result = format(units, places);
  if (rule.trailingZeros === 'FIXED' && places > 0) {
    const [whole, fraction = ''] = result.split('.');
    result = `${whole}.${fraction.padEnd(places, '0')}`;
  }
  if (!options.exact) {
    // 표시용은 정수부에 천 단위 구분 기호를 넣는다(문자열 처리라 Number 변환 없음).
    const [whole, fraction] = result.split('.');
    result = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (fraction === undefined ? '' : `.${fraction}`);
  }
  return negative && units !== 0n ? `-${result}` : result;
}

/**
 * 숫자·문자열 수량을 일반 소수 표기 문자열로 바꾼다. JS는 1e-7·1e21 같은 값을 지수 표기로 만들어
 * parseStockDecimal이 해석하지 못하므로, 지수 표기는 자릿수를 펼쳐서 정확한 소수로 만든다.
 * 유한하지 않은 숫자는 빈 문자열이다.
 */
export function plainStockQtyText(value: number | string | null | undefined): string {
  if (typeof value === 'number' && !Number.isFinite(value)) return '';
  const text = String(value ?? '').trim();
  const match = /^([+-]?)(\d*)(?:\.(\d*))?[eE]([+-]?\d+)$/.exec(text);
  if (!match) return text;
  const [, sign, whole, fraction = '', exponentText] = match;
  const exponent = Number(exponentText);
  const digits = (whole + fraction).replace(/^0+(?=\d)/, '');
  const pointAt = whole.length + exponent;
  let result: string;
  if (pointAt <= 0) result = `0.${'0'.repeat(-pointAt)}${digits}`;
  else if (pointAt >= digits.length) result = digits + '0'.repeat(pointAt - digits.length);
  else result = `${digits.slice(0, pointAt)}.${digits.slice(pointAt)}`;
  return `${sign === '-' ? '-' : ''}${result}`;
}

export function isPositiveStockQty(value: string): boolean {
  return (compareStockQty(value, '0') ?? 0) > 0;
}

/**
 * 입력 문자열을 [0, max]로 제한한다. 숫자 형식이 아니거나 소수 자릿수가 places(재고관리 소수점 정책,
 * 정책을 못 얻으면 기본 6 = 재고 수량 컬럼 numeric(19,6))를 넘으면 undefined(입력 거부).
 */
export function clampStockQty(input: string, max: string, places: number = DEFAULT_STOCK_DECIMAL_RULE.places): string | undefined {
  if (input === '') return '';
  const pattern = places > 0 ? new RegExp(`^\\d*\\.?\\d{0,${places}}$`) : /^\d*$/;
  if (!pattern.test(input)) return undefined;
  if (input === '.') return input;
  return (compareStockQty(input, max) ?? 0) > 0 ? max : input;
}
