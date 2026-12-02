import { apiGet } from '../../services/apiClient';
import type {
  CustomerPickerFilters,
  CustomerPickerKind1Option,
  CustomerPickerRow,
} from './customerPicker.types';

function text(value: unknown): string {
  return value == null ? '' : String(value);
}

function optionalId(value: unknown): number | null {
  if (value == null || value === '') return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function normalizePickerCustomer(source: Record<string, unknown>): CustomerPickerRow {
  const customerId = Number(source.customerId);
  if (!Number.isSafeInteger(customerId) || customerId <= 0) {
    throw new Error('거래처 ID 응답을 확인할 수 없습니다.');
  }
  return {
    customerId,
    customerCode: text(source.customerCode),
    customerName: text(source.customerName),
    custNameAbbr: text(source.custNameAbbr),
    businessNo: text(source.businessNo),
    presidentName: text(source.presidentName),
    businessKind1: optionalId(source.businessKind1),
    businessKind1Name: text(source.businessKind1Name),
    businessKind2: optionalId(source.businessKind2),
    businessKind2Name: text(source.businessKind2Name),
  };
}

export function normalizePickerKind1(source: Record<string, unknown>): CustomerPickerKind1Option {
  const id = optionalId(source.id);
  if (id === null) {
    throw new Error('분류1 ID 응답을 확인할 수 없습니다.');
  }
  return { id, name: text(source.name), systemCode: text(source.systemCode) || null };
}

/**
 * 거래처 선택 도움창용 거래처를 조회한다(`GET /api/v1/co/master/customers/picker`).
 * 사용 중인 거래처만, 메뉴 권한 없이 로그인 사용자 누구나 호출할 수 있다.
 * 분류1은 ID가 있으면 ID로, 없고 시스템 코드가 있으면 코드로 거른다.
 */
export async function fetchPickerCustomers(
  filters: CustomerPickerFilters,
  signal?: AbortSignal,
): Promise<CustomerPickerRow[]> {
  const query = new URLSearchParams();
  if (filters.keyword.trim()) query.set('keyword', filters.keyword.trim());
  if (filters.businessKind1 != null) query.set('businessKind1', String(filters.businessKind1));
  else if (filters.businessKind1SystemCode) query.set('businessKind1SystemCode', filters.businessKind1SystemCode);
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const result = await apiGet<{ resultList?: unknown }>(`/api/v1/co/master/customers/picker${suffix}`, signal);
  if (!Array.isArray(result.resultList)) {
    throw new Error('거래처 목록 응답을 확인할 수 없습니다.');
  }
  return result.resultList.map((row: Record<string, unknown>) => normalizePickerCustomer(row));
}

/** 도움창의 분류1 선택지(`GET /api/v1/co/master/customers/picker/classifications`). 사용 중인 분류1만 온다. */
export async function fetchPickerKind1Options(signal?: AbortSignal): Promise<CustomerPickerKind1Option[]> {
  const result = await apiGet<{ resultList?: unknown }>('/api/v1/co/master/customers/picker/classifications', signal);
  if (!Array.isArray(result.resultList)) {
    throw new Error('분류1 목록 응답을 확인할 수 없습니다.');
  }
  return result.resultList.map((row: Record<string, unknown>) => normalizePickerKind1(row));
}
