import { HIDDEN, type FieldEntry } from './fieldEntry';

export const SALES_DESTINATION_LABELS: Record<string, FieldEntry> = {
  salesDestinationId: HIDDEN('납품처 ID'),
  customerId: HIDDEN('거래처 ID'),
  destinationCode: '납품처코드',
  destinationName: '납품처명',
  businessNo: '사업자번호',
  address: '납품처주소',
  contactName: '담당자명',
  mobileNo: '휴대전화',
  telephoneNo: '전화번호',
  facsimileNo: '팩스번호',
  remark: '비고',
};
