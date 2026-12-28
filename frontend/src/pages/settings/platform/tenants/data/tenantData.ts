import type { AdminForm, CompanyForm, TenantDbStatus } from '../types/tenant.types';

export const DB_STATUS_LABELS: Record<TenantDbStatus, string> = {
  NORMAL: '정상',
  UPDATE_REQUIRED: '업데이트 필요',
  FAILED: '생성 실패',
};

export const EMPTY_COMPANY: CompanyForm = {
  businessNo: '', companyName: '', presidentName: '', corporateNo: '', businessType: '',
  businessCategory: '', postCode: '', address: '', telephoneNo: '', facsimileNo: '',
};

export const EMPTY_ADMIN: AdminForm = { adminName: '', adminEmail: '', loginId: '' };

export const DB_SERVER_OPTIONS = [
  { value: 'DEFAULT', label: '기본 서버 (중앙 DB와 동일)' },
  { value: 'CUSTOM', label: '직접 입력 (호스트·포트·계정)' },
];

export const businessDigits = (value: string): string => value.replace(/\D/g, '').slice(0, 10);

export const formatBusinessNo = (value: string): string => {
  const digits = businessDigits(value);
  return [digits.slice(0, 3), digits.slice(3, 5), digits.slice(5)].filter(Boolean).join('-');
};

export const toTenantCode = (businessNo: string): string => {
  const digits = businessDigits(businessNo);
  return digits.length === 10 ? `T${digits}` : '';
};

export const toDbName = (businessNo: string): string => {
  const code = toTenantCode(businessNo);
  return code ? `serp_${code.toLowerCase()}` : '';
};
