import { apiGet, apiPost } from '../../../../../shared/services/apiClient';
import { GridSaveReconciliationError, resolveSavedGridRows, type F1GridSavedRow } from '../../../../../shared/components/f1-grid';
import type { CustomerContactBatchPayload, CustomerContactRow } from '../types/customerContact.types';

type ApiRow = Record<string, unknown>;

function isApiRow(value: unknown): value is ApiRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown, fieldName: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`거래처담당자 ${fieldName} 응답을 확인할 수 없습니다.`);
  }
  return parsed;
}

function toText(value: unknown): string {
  return value == null ? '' : String(value);
}

function normalizeContactRow(source: ApiRow): CustomerContactRow {
  if (source.gender !== 'M' && source.gender !== 'F') {
    throw new Error('거래처담당자 성별 응답을 확인할 수 없습니다.');
  }
  if (source.useAt !== 'Y' && source.useAt !== 'N') {
    throw new Error('거래처담당자 사용 여부 응답을 확인할 수 없습니다.');
  }
  return {
    contactId: toNumber(source.contactId, 'ID'),
    useAt: source.useAt,
    contactName: toText(source.contactName),
    gender: source.gender,
    positionTitle: toText(source.positionTitle),
    dutyType: toText(source.dutyType),
    deptPosition: toText(source.deptPosition),
    mobilePhone: toText(source.mobilePhone),
    email: toText(source.email),
    phone1: toText(source.phone1),
    phone2: toText(source.phone2),
    fax: toText(source.fax),
    remark: toText(source.remark),
    cardImage: toText(source.cardImage),
    createdBy: source.createdBy == null ? undefined : toNumber(source.createdBy, '등록자 ID'),
    createdAt: source.createdAt == null ? undefined : String(source.createdAt),
    updatedBy: source.updatedBy == null ? undefined : toNumber(source.updatedBy, '수정자 ID'),
    updatedAt: source.updatedAt == null ? undefined : String(source.updatedAt),
  };
}

function toContactRows(value: unknown): CustomerContactRow[] {
  if (!Array.isArray(value) || !value.every(isApiRow)) {
    throw new Error('거래처담당자 목록 응답을 확인할 수 없습니다.');
  }
  return value.map(normalizeContactRow);
}

export async function fetchCustomerContacts(customerId: number): Promise<CustomerContactRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(
    `/api/v1/co/master/customers/${customerId}/contacts`,
  );
  return toContactRows(result.resultList);
}

export async function saveCustomerContacts(
  customerId: number,
  payload: CustomerContactBatchPayload,
  requested: CustomerContactRow[],
): Promise<F1GridSavedRow<CustomerContactRow>[]> {
  const result = await apiPost<{ item?: { contacts?: unknown; rowIdMappings?: unknown } }>(
    `/api/v1/co/master/customers/${customerId}/contacts/save-batch`,
    payload,
  );
  try {
    const contacts = toContactRows(result.item?.contacts);
    return resolveSavedGridRows(requested, contacts, result.item?.rowIdMappings, 'contactId');
  } catch (cause) {
    throw new GridSaveReconciliationError(cause);
  }
}
