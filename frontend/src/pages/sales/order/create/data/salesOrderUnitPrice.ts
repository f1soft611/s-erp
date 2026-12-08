import type { SalesUnitPrice } from '../services/salesOrder.service';
import type { SalesTaxType } from './salesOrderAmounts';

export const FOREIGN_UNIT_PRICE_MESSAGE = '외화 단가는 수주에서 사용하지 않습니다. 직접 입력해 주세요';
export const UNIT_PRICE_LOOKUP_FAILED_MESSAGE =
  '매출단가를 불러오지 못했습니다. 단가를 직접 입력해 주세요';
export const CUSTOMER_CHANGED_PRICE_MESSAGE = '거래처 변경으로 단가를 다시 불러왔습니다';

export type SalesUnitPriceOutcome =
  | { status: 'found'; price: SalesUnitPrice }
  | { status: 'none' }
  | { status: 'foreign' }
  | { status: 'error' };

export type SalesUnitPriceFetcher = (
  materialId: number,
  customerId: number,
  baseDt: string,
) => Promise<SalesUnitPrice | null>;

/**
 * 행마다 매출단가를 조회한다. 조회 실패는 던지지 않고 행별 'error'로 돌려 품목 추가를 막지 않는다.
 * 통화가 있고 KRW가 아니면 수주에서 쓰지 않으므로 'foreign'으로 분류한다.
 */
export async function lookupSalesUnitPrices(
  targets: ReadonlyArray<{ rowId: string; materialId: number }>,
  customerId: number,
  baseDt: string,
  fetcher: SalesUnitPriceFetcher,
): Promise<Map<string, SalesUnitPriceOutcome>> {
  const entries = await Promise.all(targets.map(async ({ rowId, materialId }) => {
    let outcome: SalesUnitPriceOutcome;
    try {
      const price = await fetcher(materialId, customerId, baseDt);
      if (!price) outcome = { status: 'none' };
      else if (price.currency && price.currency !== 'KRW') outcome = { status: 'foreign' };
      else outcome = { status: 'found', price };
    } catch {
      outcome = { status: 'error' };
    }
    return [rowId, outcome] as const;
  }));
  return new Map(entries);
}

/** 행이 없던 상태에서 처음 조회된 단가의 부가세 설정을 헤더 기본값으로 쓴다(발주등록과 동일). */
export function resolveHeaderTaxDefaults(
  price: Pick<SalesUnitPrice, 'taxType' | 'vatIncludedAt'>,
): { taxType: SalesTaxType; vatIncludedAt: 'Y' | 'N' } {
  const taxType = ((price.taxType as SalesTaxType | null | undefined) || 'TAXABLE');
  return {
    taxType,
    vatIncludedAt: taxType === 'TAXABLE' && price.vatIncludedAt === 'Y' ? 'Y' : 'N',
  };
}
