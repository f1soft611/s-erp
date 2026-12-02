import { resolveDecimalColumn, type DecimalColumn } from '../../../../../shared/services/decimalColumnContract';
import type { GridDecimalModuleRule, GridDecimalRule } from '../../../../../shared/services/gridDecimalPolicy.service';
import type { MaterialRow } from '../types/materialManagement.types';

/** PKG 계산에 쓰는 세 값: 단위중량(낱개 1개), PKG중량(한 포장 무게), PKG수량(한 포장의 낱개 수). */
export type PackagingField = 'materialWeight' | 'pkgWeight' | 'pkgQty';
export type PackagingRule = Pick<GridDecimalRule, 'places' | 'rounding'>;
export type PackagingRules = Record<PackagingField, PackagingRule>;

export const PACKAGING_UNIT_WEIGHT_LABEL = '단위중량';
export const PACKAGING_WEIGHT_LABEL = 'PKG중량';
export const PACKAGING_QTY_LABEL = 'PKG수량';

/** 시스템 소수점 정책(모듈 공통)에서 세 값의 소수 자릿수·반올림 규칙을 얻는다. 정책을 아직 모르면 undefined. */
export function resolvePackagingRules(
  contract: Readonly<Record<string, DecimalColumn>>,
  policy: GridDecimalModuleRule | undefined,
): PackagingRules | undefined {
  if (!policy) return undefined;
  const pick = (field: PackagingField): PackagingRule => {
    const { places, rounding } = resolveDecimalColumn(contract[field], policy);
    return { places, rounding };
  };
  return { materialWeight: pick('materialWeight'), pkgWeight: pick('pkgWeight'), pkgQty: pick('pkgQty') };
}

/** 정책 자릿수·반올림으로 맞춘다. 부동소수 오차(1.005 등)를 15자리 정밀도로 먼저 정리한 뒤 올림·내림·반올림한다. */
export function roundByRule(value: number, rule: PackagingRule): number {
  const factor = 10 ** rule.places;
  const scaled = Number((Math.abs(value) * factor).toPrecision(15));
  const rounded = rule.rounding === 'UP' ? Math.ceil(scaled) : rule.rounding === 'DOWN' ? Math.floor(scaled) : Math.round(scaled);
  return (Math.sign(value) * rounded) / factor;
}

function toNumber(raw: unknown): number | null | undefined {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'string' && !raw.trim()) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

/** 단위중량이 0보다 커야 PKG중량·PKG수량을 입력·계산할 수 있다. */
export function isPackagingEditable(row: Pick<MaterialRow, 'materialWeight'>): boolean {
  return typeof row.materialWeight === 'number' && row.materialWeight > 0;
}

/**
 * 세 값 중 하나가 바뀔 때 함께 바뀌는 값들.
 * - PKG중량 입력: PKG수량 = PKG중량 ÷ 단위중량 (마지막 입력 = PKG중량)
 * - PKG수량 입력: PKG중량 = PKG수량 × 단위중량 (마지막 입력 = PKG수량)
 * - 단위중량 변경: 마지막 입력 쪽(기억이 없으면 PKG수량)을 유지하고 다른 쪽을 다시 계산. 단위중량이 비거나 0이면 PKG 값을 비운다.
 * 정책 규칙을 모르면(불러오기 전) 계산하지 않고 입력 값만 반영한다.
 */
export function packagingPatch(
  row: Pick<MaterialRow, 'materialWeight' | 'pkgWeight' | 'pkgQty' | 'pkgBasis'>,
  field: PackagingField,
  raw: unknown,
  rules: PackagingRules | undefined,
): Partial<MaterialRow> {
  const value = toNumber(raw);
  if (value === undefined) return { [field]: raw } as Partial<MaterialRow>;

  if (field === 'materialWeight') {
    if (value === null || value <= 0) return { materialWeight: value, pkgWeight: null, pkgQty: null };
    if (!rules) return { materialWeight: value };
    const { pkgWeight, pkgQty } = row;
    if (row.pkgBasis === 'WEIGHT' && pkgWeight != null) {
      return { materialWeight: value, pkgQty: roundByRule(pkgWeight / value, rules.pkgQty) };
    }
    if (pkgQty != null) return { materialWeight: value, pkgWeight: roundByRule(pkgQty * value, rules.pkgWeight) };
    if (pkgWeight != null) return { materialWeight: value, pkgQty: roundByRule(pkgWeight / value, rules.pkgQty) };
    return { materialWeight: value };
  }

  const unit = row.materialWeight;
  const hasUnit = typeof unit === 'number' && unit > 0;
  if (field === 'pkgWeight') {
    if (value === null) return { pkgWeight: null, pkgQty: null, pkgBasis: 'WEIGHT' };
    if (!hasUnit || !rules) return { pkgWeight: value, pkgBasis: 'WEIGHT' };
    return { pkgWeight: value, pkgQty: roundByRule(value / unit, rules.pkgQty), pkgBasis: 'WEIGHT' };
  }
  if (value === null) return { pkgQty: null, pkgWeight: null, pkgBasis: 'QTY' };
  if (!hasUnit || !rules) return { pkgQty: value, pkgBasis: 'QTY' };
  return { pkgQty: value, pkgWeight: roundByRule(value * unit, rules.pkgWeight), pkgBasis: 'QTY' };
}
