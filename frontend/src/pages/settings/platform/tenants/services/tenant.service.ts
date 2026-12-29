import { apiGet, apiPost } from '../../../../../shared/services/apiClient';
import { EMPTY_ADMIN, EMPTY_COMPANY } from '../data/tenantData';
import type { TenantCreateRequest, TenantDbStatus, TenantMigrationResult, TenantRetryTarget, TenantRow, TenantRunResult } from '../types/tenant.types';

const BASE_URL = '/api/v1/system/tenant-databases';
const STATUSES: readonly TenantDbStatus[] = ['CREATING', 'NORMAL', 'FAILED'];

type ApiRow = Record<string, unknown>;

function toTenantRow(source: unknown): TenantRow {
  const row = (typeof source === 'object' && source !== null ? source : {}) as ApiRow;
  const dbStatus = STATUSES.find((status) => status === row.dbStatus);
  if (!dbStatus || typeof row.tenantId !== 'number' || typeof row.tenantCode !== 'string') {
    throw new Error('테넌트 목록 응답을 확인할 수 없습니다.');
  }
  return {
    id: String(row.tenantId),
    tenantCode: row.tenantCode,
    tenantName: String(row.tenantName ?? ''),
    dbName: String(row.dbName ?? ''),
    dbServer: '기본 서버',
    dbStatus,
    appliedVersion: String(row.appliedVersion || '-'),
    pendingCount: Number(row.pendingCount) || 0,
    use: row.useAt === 'Y',
    central: row.central === true,
    failedStep: typeof row.failedStep === 'string' ? row.failedStep : undefined,
  };
}

function toRunResult(result: { item?: TenantRunResult }): TenantRunResult {
  if (!result.item || !STATUSES.includes(result.item.dbStatus)) {
    throw new Error('DB 생성 결과를 확인할 수 없습니다. 목록에서 상태를 확인해 주세요.');
  }
  return result.item;
}

export async function createTenant(request: TenantCreateRequest): Promise<TenantRunResult> {
  return toRunResult(await apiPost<{ item?: TenantRunResult }>(BASE_URL, request));
}

export async function retryTenant(tenantId: string, request: TenantCreateRequest): Promise<TenantRunResult> {
  return toRunResult(await apiPost<{ item?: TenantRunResult }>(`${BASE_URL}/${tenantId}/retry`, request));
}

/** 저장된 입력값에는 빈 항목이 null 로 올 수 있어 빈 문자열로 바꾼다. */
export async function fetchRetryTarget(tenantId: string): Promise<TenantRetryTarget> {
  const result = await apiGet<{ item?: { request?: TenantCreateRequest } }>(`${BASE_URL}/${tenantId}`);
  const request = result.item?.request;
  if (!request) throw new Error('다시 시도할 입력값을 찾지 못했습니다.');
  const filled = <T extends Record<string, string>>(empty: T, source: Record<string, unknown>): T =>
    Object.fromEntries(Object.keys(empty).map((key) => [key, String(source[key] ?? '')])) as T;
  return {
    tenantId,
    request: { company: filled(EMPTY_COMPANY, request.company), admin: filled(EMPTY_ADMIN, request.admin) },
  };
}

export async function migrateTenant(tenantId: string): Promise<TenantMigrationResult> {
  const result = await apiPost<{ item?: TenantMigrationResult }>(`${BASE_URL}/${tenantId}/migrate`, {});
  if (!result.item || typeof result.item.success !== 'boolean') throw new Error('마이그레이션 결과를 확인할 수 없습니다.');
  return result.item;
}

export async function fetchTenantRows(): Promise<TenantRow[]> {
  const result = await apiGet<{ resultList?: unknown }>(BASE_URL);
  if (!Array.isArray(result.resultList)) throw new Error('테넌트 목록 응답을 확인할 수 없습니다.');
  return result.resultList.map(toTenantRow);
}
