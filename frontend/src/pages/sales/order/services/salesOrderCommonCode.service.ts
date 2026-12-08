import {
  fetchCommonCodeGroups,
  fetchCommonCodeItems,
} from '../../../co/master/common-code/services/commonCodeManagement.service';

export type SalesOrderCodeOption = {
  value: string;
  label: string;
};

export type SalesOrderCommonCodes = {
  orderStatusOptions: SalesOrderCodeOption[];
  progressStatusOptions: SalesOrderCodeOption[];
  deliveryMethodOptions: SalesOrderCodeOption[];
  taxTypeOptions: SalesOrderCodeOption[];
  receiptMethodOptions: SalesOrderCodeOption[];
  orderTypeOptions: SalesOrderCodeOption[];
};

/** 공통코드 SALES_TAX_TYPE이 비어 있거나 조회되지 않을 때도 선택박스가 동작하도록 하는 고정 선택지 */
export const DEFAULT_SALES_TAX_TYPE_OPTIONS: SalesOrderCodeOption[] = [
  { value: 'TAXABLE', label: '과세' },
  { value: 'ZERO_RATED', label: '영세' },
  { value: 'EXEMPT', label: '면세' },
];

const SALES_ORDER_CODE_GROUPS = {
  orderStatus: 'SALES_ORDER_STATUS',
  deliveryMethod: 'SALES_DELIVERY_METHOD',
  taxType: 'SALES_TAX_TYPE',
  receiptMethod: 'SALES_RECEIPT_METHOD',
  orderType: 'SALES_ORDER_TYPE',
} as const;

const HEADER_ORDER_STATUS_CODES = new Set([
  '수주등록',
  '생산대기',
  '생산중',
  '출하완료',
  '취소',
]);

function toOptions(
  items: Awaited<ReturnType<typeof fetchCommonCodeItems>>,
): SalesOrderCodeOption[] {
  return items
    .filter((item) => item.useAt === 'Y')
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((item) => ({ value: item.itemCode, label: item.itemNm }));
}

export async function fetchSalesOrderCommonCodes(): Promise<SalesOrderCommonCodes> {
  const groups = await fetchCommonCodeGroups();
  const statusGroup = groups.find(
    (group) => group.groupCode === SALES_ORDER_CODE_GROUPS.orderStatus && group.useAt === 'Y',
  );
  const deliveryMethodGroup = groups.find(
    (group) => group.groupCode === SALES_ORDER_CODE_GROUPS.deliveryMethod && group.useAt === 'Y',
  );
  const taxTypeGroup = groups.find(
    (group) => group.groupCode === SALES_ORDER_CODE_GROUPS.taxType && group.useAt === 'Y',
  );
  const receiptMethodGroup = groups.find(
    (group) => group.groupCode === SALES_ORDER_CODE_GROUPS.receiptMethod && group.useAt === 'Y',
  );
  const orderTypeGroup = groups.find(
    (group) => group.groupCode === SALES_ORDER_CODE_GROUPS.orderType && group.useAt === 'Y',
  );
  const [statusItems, deliveryMethodItems, taxTypeItems, receiptMethodItems, orderTypeItems] = await Promise.all([
    statusGroup ? fetchCommonCodeItems(statusGroup.id) : Promise.resolve([]),
    deliveryMethodGroup ? fetchCommonCodeItems(deliveryMethodGroup.id) : Promise.resolve([]),
    taxTypeGroup ? fetchCommonCodeItems(taxTypeGroup.id) : Promise.resolve([]),
    receiptMethodGroup ? fetchCommonCodeItems(receiptMethodGroup.id) : Promise.resolve([]),
    orderTypeGroup ? fetchCommonCodeItems(orderTypeGroup.id) : Promise.resolve([]),
  ]);
  const taxTypeOptions = toOptions(taxTypeItems);
  const progressStatusOptions = toOptions(statusItems);

  return {
    orderStatusOptions: progressStatusOptions.filter((option) =>
      HEADER_ORDER_STATUS_CODES.has(option.value),
    ),
    progressStatusOptions,
    deliveryMethodOptions: toOptions(deliveryMethodItems),
    taxTypeOptions: taxTypeOptions.length ? taxTypeOptions : DEFAULT_SALES_TAX_TYPE_OPTIONS,
    receiptMethodOptions: toOptions(receiptMethodItems),
    orderTypeOptions: toOptions(orderTypeItems),
  };
}

export function getSalesOrderCodeLabel(
  options: SalesOrderCodeOption[],
  value: string | null | undefined,
): string {
  if (!value) return '';
  return options.find((option) => option.value === value)?.label ?? value;
}
