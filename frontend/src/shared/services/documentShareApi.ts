import { apiGet, apiPost, normalizeApiErrorMessage } from './apiClient';
import { ApiNetworkError, ApiResponseError } from './apiErrors';
import { resolveApiBaseUrl } from './authService';
import type {
  CreateShareRequest,
  CreatedShare,
  MailSendOutcome,
  SendShareMailRequest,
  ShareListItem,
  SharedMeta,
} from '../components/document-share/types';

export const createShare = (req: CreateShareRequest): Promise<CreatedShare> =>
  apiPost<CreatedShare>('/api/v1/common/shares', req);

export const sendShareMail = (shareId: number, req: SendShareMailRequest): Promise<MailSendOutcome> =>
  apiPost<MailSendOutcome>(`/api/v1/common/shares/${shareId}/mail`, req);

export async function cancelShare(shareId: number): Promise<void> {
  await apiPost<unknown>(`/api/v1/common/shares/${shareId}/cancel`, {});
}

export async function listShares(docType: string, docRefId: number): Promise<ShareListItem[]> {
  const response = await apiGet<{ resultList?: ShareListItem[] }>(
    `/api/v1/common/shares?docType=${encodeURIComponent(docType)}&docRefId=${docRefId}`,
  );
  return response.resultList ?? [];
}

// 공개 열람 API: 로그인 정보나 토큰 갱신 없이 호출한다.
async function publicRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${resolveApiBaseUrl()}${path}`, {
      ...init,
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch {
    throw new ApiNetworkError();
  }
  if (response.status === 204) return undefined as T;
  let body: { result?: T; resultMessage?: string; message?: string } = {};
  try {
    body = JSON.parse(await response.text()) ?? {};
  } catch {
    if (response.ok) throw new ApiResponseError('요청을 처리하지 못했습니다.', response.status);
  }
  if (!response.ok) {
    const result = body.result as { reason?: unknown } | undefined;
    throw new ApiResponseError(
      normalizeApiErrorMessage(body.resultMessage || body.message), response.status,
      typeof result?.reason === 'string' ? result.reason : undefined);
  }
  return (body.result ?? {}) as T;
}

const sharePath = (token: string) => `/api/public/shares/${encodeURIComponent(token)}`;

export const getShortLinkScope = (token: string): Promise<{ scope: 'INTERNAL' | 'EXTERNAL' | null }> =>
  publicRequest(`/api/public/short-links/${encodeURIComponent(token)}`);

export const getSharedMeta = (token: string): Promise<SharedMeta> =>
  publicRequest<SharedMeta>(sharePath(token));

export const verifySharedCode = (token: string, code: string): Promise<{ payload: unknown }> =>
  publicRequest<{ payload: unknown }>(`${sharePath(token)}/verify`, {
    method: 'POST', body: JSON.stringify({ code }),
  });

export async function logSharedPrint(token: string): Promise<void> {
  await publicRequest<void>(`${sharePath(token)}/print-log`, { method: 'POST' });
}
