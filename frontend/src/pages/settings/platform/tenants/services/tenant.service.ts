import type { TenantRow } from '../types/tenant.types';

/** 화면 확인 단계의 예시 데이터. 테넌트 DB 관리 API를 만들면 이 파일을 API 호출로 바꾼다. */
const SAMPLE_TENANTS: TenantRow[] = [
  { id: '1', tenantCode: 'T1000000001', tenantName: '플랫폼', dbName: 's-erp_central', dbServer: '기본 서버', dbStatus: 'NORMAL', appliedVersion: '20261224_1000', pendingCount: 0, use: true, central: true },
  { id: '2', tenantCode: 'T2000000001', tenantName: '예시상사', dbName: 'serp_t2000000001', dbServer: '기본 서버', dbStatus: 'UPDATE_REQUIRED', appliedVersion: '20261215_1506', pendingCount: 2, use: true, central: false },
  { id: '3', tenantCode: 'T2000000002', tenantName: '샘플식품', dbName: 'serp_t2000000002', dbServer: '기본 서버', dbStatus: 'FAILED', appliedVersion: '-', pendingCount: 0, use: false, central: false },
];

export function fetchTenantRows(): TenantRow[] {
  return SAMPLE_TENANTS.map((row) => ({ ...row }));
}
