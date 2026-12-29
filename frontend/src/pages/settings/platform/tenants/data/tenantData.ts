import type { AdminForm, CompanyForm, TenantDbStatus } from '../types/tenant.types';

export const DB_STATUS_LABELS: Record<TenantDbStatus, string> = {
  CREATING: '생성 중',
  NORMAL: '정상',
  UPDATE_REQUIRED: '업데이트 필요',
  FAILED: '생성 실패',
};

export const CREATE_STEPS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'DATABASE', label: 'DB 만들기' },
  { code: 'SCHEMA', label: '구조 만들기' },
  { code: 'TENANT', label: '회사 정보 입력' },
  { code: 'SEED', label: '기초 데이터 입력' },
  { code: 'ADMIN', label: '관리자 계정 생성' },
  { code: 'DONE', label: '마지막 확인' },
];

export const stepLabel = (code?: string | null): string =>
  CREATE_STEPS.find((step) => step.code === code)?.label ?? '생성';

/** 서버 검증(TenantCreateRequestValidator)과 같은 규칙. */
export const isUsableLoginId = (value: string): boolean =>
  /^[A-Za-z0-9._-]{4,30}$/.test(value.trim()) && value.trim().toLowerCase() !== 'f1soft';

export const EMPTY_COMPANY: CompanyForm = {
  businessNo: '', companyName: '', presidentName: '', corporateNo: '', businessType: '',
  businessCategory: '', postCode: '', address: '', telephoneNo: '', facsimileNo: '',
};

export const EMPTY_ADMIN: AdminForm = { adminName: '', adminEmail: '', loginId: '' };

export const DB_SERVER_OPTIONS = [
  { value: 'DEFAULT', label: '기본 서버 (중앙 DB와 동일)' },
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
