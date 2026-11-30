import type { F1GridChanges } from '../../../../../shared/components/f1-grid';
import type { CustomerRow } from '../types/customerManagement.types';

/** 거래처 분류1 시스템 코드 중 본사. 본사 거래처는 회사정보와 연동된다. */
export const HEADQUARTERS_SYSTEM_CODE = 'HQ';

/** 이번 저장으로 처음 본사(분류1 HQ)가 되는 거래처 이름. 이미 본사였던 거래처의 수정은 확인 없이 저장한다. */
export function firstHeadquartersNames(changes: F1GridChanges<CustomerRow>, savedRows: CustomerRow[]): string[] {
  const wasHeadquarters = new Set(
    savedRows
      .filter((row) => row.businessKind1SystemCode === HEADQUARTERS_SYSTEM_CODE)
      .map((row) => String(row.customerId)),
  );
  return [...changes.insertedRows, ...changes.updatedRows]
    .filter((row) => row.businessKind1SystemCode === HEADQUARTERS_SYSTEM_CODE
      && !wasHeadquarters.has(String(row.customerId)))
    .map((row) => row.customerName.trim() || '새 거래처');
}
