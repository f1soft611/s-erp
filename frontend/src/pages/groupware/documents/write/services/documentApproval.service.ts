import {
  apiDelete,
  apiDownload,
  apiGet,
  apiGetBlob,
  apiPost,
  apiPostFormData,
  apiPut,
  ApiResponseError,
} from '../../../../../shared/services/apiClient';
import { fetchReactionSummaries } from '../../../../../shared/services/reaction.service';
import type {
  DocumentApprovalDraftRequest,
  DocumentApprovalDraftResponse,
  DocumentApprovalActionRequest,
  ApprovalDocumentStatus,
  DocumentApprovalDetail,
  DocumentApprovalFeedRecord,
  DocumentApprovalRecord,
  DocumentApprovalPinState,
  DocumentApprovalReferenceAddResult,
  DocumentApprovalPage,
  DocumentApprovalPageRequest,
  DocumentApprovalScope,
  DocumentApprovalSummary,
  DocumentDraftEmbeddedImageUpload,
  DocumentDraftAttachmentResponse,
  DocumentApprovalComment,
  DocumentApprovalCommentAttachment,
  DocumentApprovalCommentPage,
  DocumentApprovalPageSystemEvent,
  DocumentFileItem,
  DocumentFilePage,
  DocumentFileQuery,
} from '../types/documentWrite.types';
export { getExternalLinkPreview } from '../../../../../shared/services/contentLinkPreview.service';
export type { ExternalLinkPreview } from '../../../../../shared/services/contentLinkPreview.service';

const APPROVAL_API = '/api/v1/groupware/approvals';

export async function createDocumentShareToken(documentId: number): Promise<string> {
  requireApprovalId(documentId, '문서 ID');
  const response = await apiPost<{ item?: { token?: string } }>(
    `${APPROVAL_API}/documents/${documentId}/share-link`, {},
  );
  const token = response.item?.token;
  if (typeof token !== 'string' || !/^v1\.[A-Za-z0-9_-]{59}$/.test(token)) {
    throw new Error('문서 공유 링크를 확인할 수 없습니다.');
  }
  return token;
}

export async function getSharedDocumentPreview(token: string): Promise<DocumentApprovalRecord> {
  const response = await apiGet<{ item?: unknown }>(
    `${APPROVAL_API}/shared-document?${new URLSearchParams({ token })}`,
  );
  if (!isDocumentApprovalRecord(response.item)) {
    throw new Error('문서 미리보기 응답을 확인할 수 없습니다.');
  }
  return response.item;
}

function isDocumentFileItem(value: unknown): value is DocumentFileItem {
  return isObject(value)
    && Number.isSafeInteger(value.fileId) && Number(value.fileId) > 0
    && typeof value.fileName === 'string' && value.fileName.trim().length > 0
    && Number.isSafeInteger(value.fileSize) && Number(value.fileSize) >= 0
    && (value.mimeType === null || typeof value.mimeType === 'string')
    && typeof value.uploadedByName === 'string'
    && typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt))
    && Number.isSafeInteger(value.electronicApprovalId) && Number(value.electronicApprovalId) > 0
    && typeof value.documentTitle === 'string'
    && (value.commentId === null || (Number.isSafeInteger(value.commentId) && Number(value.commentId) > 0));
}

export async function listDocumentFiles(query: DocumentFileQuery): Promise<DocumentFilePage> {
  const params = new URLSearchParams({ scope: query.scope });
  if (query.documentType) params.set('documentType', query.documentType);
  if (query.electronicApprovalId !== undefined) {
    requireApprovalId(query.electronicApprovalId, '문서 ID');
    params.set('electronicApprovalId', String(query.electronicApprovalId));
  }
  if (query.beforeFileId !== undefined) {
    requireApprovalId(query.beforeFileId, '파일 커서');
    params.set('beforeFileId', String(query.beforeFileId));
  }
  const response = await apiGet<unknown>(`${APPROVAL_API}/files?${params}`);
  if (!isObject(response) || !Array.isArray(response.resultList)
    || !response.resultList.every(isDocumentFileItem) || response.resultList.length > 20
    || new Set(response.resultList.map((item) => item.fileId)).size !== response.resultList.length
    || typeof response.hasNext !== 'boolean'
    || (response.hasNext
      ? response.resultList.length !== 20 || response.nextBeforeFileId !== response.resultList[19].fileId
      : response.nextBeforeFileId !== null)) {
    throw new Error('파일 목록 응답을 확인할 수 없습니다.');
  }
  return {
    resultList: response.resultList,
    hasNext: response.hasNext,
    nextBeforeFileId: response.hasNext ? response.resultList[19].fileId : null,
  };
}

export class UnknownAttachmentUploadOutcomeError extends Error {
  constructor() {
    super('첨부 업로드 결과를 확인할 수 없습니다.');
    this.name = 'UnknownAttachmentUploadOutcomeError';
  }
}

const DOCUMENT_STATUSES = new Set([
  'DRAFT',
  'PENDING',
  'IN_PROGRESS',
  'REVISION_REQUESTED',
  'COMPLETED',
  'REJECTED',
]);
const DOCUMENT_TYPES = new Set([
  'DRAFTING',
  'BUSINESS_CONTACT',
  'EXPENSE_RESOLUTION',
  'ATTENDANCE_APPLICATION',
]);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isWorkflowStatus(value: unknown): value is ApprovalDocumentStatus {
  return typeof value === 'string' && DOCUMENT_STATUSES.has(value);
}

function isDocumentNo(value: unknown): value is string {
  return typeof value === 'string' && /^EA-\d{8}-\d{4,}$/.test(value);
}

function requireApprovalId(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label}가 올바르지 않습니다.`);
  }
}

function isApprovalComment(value: unknown, electronicApprovalId: number): value is DocumentApprovalComment {
  return (
    isObject(value) &&
    Number.isSafeInteger(value.commentId) &&
    Number(value.commentId) > 0 &&
    value.ownerId === electronicApprovalId &&
    value.commentType === 'USER' &&
    typeof value.content === 'string' &&
    (typeof value.writerId === 'string' ||
      (value.deletedYn === 'Y' && value.writerId === null)) &&
    typeof value.writerName === 'string'
  );
}

function isApprovalPageSystemEvent(
  value: unknown,
  electronicApprovalId: number,
): value is DocumentApprovalPageSystemEvent {
  return (
    isObject(value) &&
    Number.isSafeInteger(value.commentId) &&
    Number(value.commentId) > 0 &&
    value.ownerId === electronicApprovalId &&
    value.commentType === 'SYSTEM' &&
    typeof value.eventType === 'string' &&
    typeof value.content === 'string' &&
    typeof value.writerName === 'string' &&
    (value.createdAt === undefined ||
      value.createdAt === null ||
      typeof value.createdAt === 'string')
  );
}

function validateCommentAttachment(value: unknown): value is DocumentDraftAttachmentResponse {
  return (
    isObject(value) &&
    Number.isSafeInteger(value.fileId) &&
    Number(value.fileId) > 0
  );
}

function isDocumentApprovalFeedRecord(value: unknown): value is DocumentApprovalFeedRecord {
  return (
    isObject(value) &&
    Number.isSafeInteger(value.electronicApprovalId) &&
    Number(value.electronicApprovalId) > 0 &&
    isDocumentNo(value.documentNo) &&
    typeof value.title === 'string' &&
    typeof value.contentsJson === 'string' &&
    typeof value.contentsHtml === 'string' &&
    typeof value.contentsText === 'string' &&
    Number.isSafeInteger(value.viewCount) &&
    Number(value.viewCount) >= 0 &&
    typeof value.isDrafter === 'boolean' &&
    (value.draftingWorkCategoryId === null ||
      Number.isSafeInteger(value.draftingWorkCategoryId)) &&
    Array.isArray(value.approvalLines) &&
    Array.isArray(value.attachments) &&
    Array.isArray(value.systemEvents) &&
    value.systemEvents.every((event) =>
      isApprovalPageSystemEvent(event, Number(value.electronicApprovalId)),
    ) &&
    Array.isArray(value.comments) &&
    value.comments.every((comment) =>
      isApprovalComment(comment, Number(value.electronicApprovalId)),
    ) &&
    Number.isSafeInteger(value.commentCount) &&
    Number(value.commentCount) >= 0 &&
    typeof value.hasPreviousComments === 'boolean' &&
    (value.nextBeforeCommentId === null ||
      (Number.isSafeInteger(value.nextBeforeCommentId) &&
        Number(value.nextBeforeCommentId) > 0))
  );
}

function isDocumentApprovalRecord(value: unknown): value is DocumentApprovalRecord {
  return isObject(value)
    && Number.isSafeInteger(value.electronicApprovalId)
    && Number(value.electronicApprovalId) > 0
    && isDocumentNo(value.documentNo)
    && typeof value.eabusNo === 'string'
    && typeof value.documentType === 'string'
    && DOCUMENT_TYPES.has(value.documentType)
    && typeof value.documentStatus === 'string'
    && isWorkflowStatus(value.documentStatus)
    && typeof value.title === 'string'
    && typeof value.drafterName === 'string'
    && typeof value.summary === 'string';
}

export function isDefiniteAttachmentUploadFailure(error: unknown): boolean {
  return error instanceof ApiResponseError && error.status >= 400 && error.status < 500;
}

export async function saveDocumentDraft(
  request: DocumentApprovalDraftRequest,
  electronicApprovalId: number | null,
): Promise<DocumentApprovalDraftResponse> {
  const path = electronicApprovalId === null
    ? `${APPROVAL_API}/drafts`
    : `${APPROVAL_API}/drafts/${electronicApprovalId}`;
  const response = electronicApprovalId === null
    ? await apiPost<{ item?: DocumentApprovalDraftResponse }>(path, request)
    : await apiPut<{ item?: DocumentApprovalDraftResponse }>(path, request);
  const item = response.item;
  if (
    !item ||
    !Number.isSafeInteger(item.electronicApprovalId) ||
    item.electronicApprovalId <= 0 ||
    !isDocumentNo(item.documentNo) ||
    (item.documentStatus !== 'DRAFT' && item.documentStatus !== 'REVISION_REQUESTED')
  ) {
    throw new Error('임시저장 응답을 확인할 수 없습니다.');
  }
  return item;
}

export async function submitDocumentApproval(
  electronicApprovalId: number,
  request: DocumentApprovalDraftRequest,
): Promise<DocumentApprovalDraftResponse> {
  const isBusinessContact = request.documentType === 'BUSINESS_CONTACT';
  const response = await apiPost<{ item?: DocumentApprovalDraftResponse }>(
    `${APPROVAL_API}/${electronicApprovalId}/submit`,
    request,
  );
  const item = response.item;
  if (
    !item ||
    item.electronicApprovalId !== electronicApprovalId ||
    !isDocumentNo(item.documentNo) ||
    item.documentStatus !== (isBusinessContact ? 'COMPLETED' : 'PENDING') ||
    !item.eabusNo?.trim() ||
    !item.submittedAt?.trim()
  ) {
    throw new Error(isBusinessContact
      ? '업무연락 발송 응답을 확인할 수 없습니다.'
      : '결재신청 응답을 확인할 수 없습니다.');
  }
  return item;
}

/** 피드 카드마다 따로 조회하지 않도록 서버 좋아요·북마크 요약을 한 번에 붙인다. 실패하면 0/false. */
async function withReactions(
  records: DocumentApprovalFeedRecord[],
): Promise<DocumentApprovalFeedRecord[]> {
  const summaries = await fetchReactionSummaries(
    'DOCUMENT',
    records.map((record) => record.electronicApprovalId),
  );
  return records.map((record) => {
    const state = summaries[record.electronicApprovalId];
    return {
      ...record,
      likeCount: state?.likeCount ?? 0,
      liked: state?.liked ?? false,
      bookmarked: state?.bookmarked ?? false,
    };
  });
}

export function listDocumentApprovals(
  scope: DocumentApprovalScope | undefined,
  documentType: DocumentApprovalRecord['documentType'] | undefined,
  electronicApprovalId: number | undefined,
  includeDetails: true,
  page: DocumentApprovalPageRequest,
): Promise<DocumentApprovalPage<DocumentApprovalFeedRecord>>;
export function listDocumentApprovals(
  scope: DocumentApprovalScope | undefined,
  documentType: DocumentApprovalRecord['documentType'] | undefined,
  electronicApprovalId: number | undefined,
  includeDetails: true,
): Promise<DocumentApprovalFeedRecord[]>;
export function listDocumentApprovals(
  scope: DocumentApprovalScope | undefined,
  documentType: DocumentApprovalRecord['documentType'] | undefined,
  electronicApprovalId: number | undefined,
  includeDetails: false,
  page: DocumentApprovalPageRequest,
): Promise<DocumentApprovalPage<DocumentApprovalRecord>>;
export function listDocumentApprovals(
  scope?: DocumentApprovalScope,
  documentType?: DocumentApprovalRecord['documentType'],
  electronicApprovalId?: number,
  includeDetails?: false,
): Promise<DocumentApprovalRecord[]>;
export async function listDocumentApprovals(
  scope: DocumentApprovalScope = 'ALL',
  documentType?: DocumentApprovalRecord['documentType'],
  electronicApprovalId?: number,
  includeDetails = false,
  page?: DocumentApprovalPageRequest,
): Promise<
  | DocumentApprovalRecord[]
  | DocumentApprovalFeedRecord[]
  | DocumentApprovalPage<DocumentApprovalRecord>
  | DocumentApprovalPage<DocumentApprovalFeedRecord>
> {
  const query = new URLSearchParams({ scope });
  if (documentType) query.set('documentType', documentType);
  if (electronicApprovalId !== undefined) {
    query.set('electronicApprovalId', String(electronicApprovalId));
  }
  if (includeDetails) query.set('includeDetails', 'true');
  if (page) {
    if (!Number.isSafeInteger(page.offset) || page.offset < 0
      || !Number.isSafeInteger(page.limit) || page.limit < 1 || page.limit > 20) {
      throw new Error('문서 페이지 범위가 올바르지 않습니다.');
    }
    query.set('offset', String(page.offset));
    query.set('limit', String(page.limit));
  }
  const response = await apiGet<{
    resultList?: unknown[];
    totalRowCount?: number;
  }>(
    `${APPROVAL_API}/documents?${query.toString()}`,
  );
  if (!Array.isArray(response.resultList)) {
    throw new Error('전자결재 문서 목록 응답을 확인할 수 없습니다.');
  }
  if (includeDetails) {
    const records = response.resultList.filter(isDocumentApprovalFeedRecord);
    if (records.length !== response.resultList.length) {
      throw new Error('전자결재 문서 피드 응답을 확인할 수 없습니다.');
    }
    if (page) {
      if (!isValidDocumentApprovalPage(response.totalRowCount, records.length, page)) {
        throw new Error('전자결재 문서 페이지 응답을 확인할 수 없습니다.');
      }
      return {
        resultList: await withReactions(records),
        totalRowCount: response.totalRowCount,
      };
    }
    return withReactions(records);
  }
  const records = response.resultList.filter(isDocumentApprovalRecord);
  if (records.length !== response.resultList.length) {
    throw new Error('전자결재 문서 목록 응답을 확인할 수 없습니다.');
  }
  if (page) {
    if (!isValidDocumentApprovalPage(response.totalRowCount, records.length, page)) {
      throw new Error('전자결재 문서 페이지 응답을 확인할 수 없습니다.');
    }
    return { resultList: records, totalRowCount: response.totalRowCount };
  }
  return records;
}

function isValidDocumentApprovalPage(
  totalRowCount: unknown,
  resultCount: number,
  page: DocumentApprovalPageRequest,
): totalRowCount is number {
  return Number.isSafeInteger(totalRowCount)
    && Number(totalRowCount) >= 0
    && Number(totalRowCount) >= page.offset + resultCount
    && !(resultCount === 0 && page.offset < Number(totalRowCount));
}

export function listPinnedDocumentApprovals(
  scope: DocumentApprovalScope | undefined,
  documentType: DocumentApprovalRecord['documentType'] | undefined,
  electronicApprovalId: number | undefined,
  includeDetails: true,
): Promise<DocumentApprovalFeedRecord[]>;
export function listPinnedDocumentApprovals(
  scope?: DocumentApprovalScope,
  documentType?: DocumentApprovalRecord['documentType'],
  electronicApprovalId?: number,
  includeDetails?: false,
): Promise<DocumentApprovalRecord[]>;
export async function listPinnedDocumentApprovals(
  scope: DocumentApprovalScope = 'ALL',
  documentType?: DocumentApprovalRecord['documentType'],
  electronicApprovalId?: number,
  includeDetails = false,
): Promise<DocumentApprovalRecord[] | DocumentApprovalFeedRecord[]> {
  const query = new URLSearchParams({ scope });
  if (documentType) query.set('documentType', documentType);
  if (electronicApprovalId !== undefined) {
    query.set('electronicApprovalId', String(electronicApprovalId));
  }
  if (includeDetails) query.set('includeDetails', 'true');
  const response = await apiGet<{
    resultList?: Array<DocumentApprovalRecord | DocumentApprovalFeedRecord>;
    totalRowCount?: number;
  }>(`${APPROVAL_API}/documents/pinned?${query.toString()}`);
  const { resultList, totalRowCount } = response;
  if (
    !Array.isArray(resultList)
    || typeof totalRowCount !== 'number'
    || !Number.isSafeInteger(totalRowCount)
    || totalRowCount < 0
    || totalRowCount !== resultList.length
  ) {
    throw new Error('고정 문서 목록 응답을 확인할 수 없습니다.');
  }
  if (
    includeDetails &&
    !resultList.every(isDocumentApprovalFeedRecord)
  ) {
    throw new Error('고정 문서 피드 응답을 확인할 수 없습니다.');
  }
  return includeDetails
    ? withReactions(resultList as DocumentApprovalFeedRecord[])
    : resultList;
}

export async function pinDocumentApproval(
  electronicApprovalId: number,
): Promise<DocumentApprovalPinState> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const response = await apiPut<{ item?: DocumentApprovalPinState }>(
    `${APPROVAL_API}/documents/${electronicApprovalId}/pin`,
    undefined,
  );
  const item = response.item;
  if (
    !item
    || item.electronicApprovalId !== electronicApprovalId
    || item.pinned !== true
  ) {
    throw new Error('문서 고정 응답을 확인할 수 없습니다.');
  }
  return item;
}

export async function unpinDocumentApproval(
  electronicApprovalId: number,
): Promise<DocumentApprovalPinState> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const response = await apiDelete<{ item?: DocumentApprovalPinState }>(
    `${APPROVAL_API}/documents/${electronicApprovalId}/pin`,
  );
  const item = response.item;
  if (
    !item
    || item.electronicApprovalId !== electronicApprovalId
    || item.pinned !== false
  ) {
    throw new Error('문서 고정 해제 응답을 확인할 수 없습니다.');
  }
  return item;
}

export async function getDocumentApprovalSummary(): Promise<DocumentApprovalSummary> {
  const response = await apiGet<{ item?: unknown }>(
    `${APPROVAL_API}/summary`,
  );
  const item = response.item;
  if (
    !isObject(item) ||
    ![
      item.actionRequiredCount,
      item.inProgressCount,
      item.draftCount,
      item.completedCount,
      item.revisionRequestedCount,
      item.rejectedCount,
      item.referenceConfirmationRequiredCount,
      item.finalConfirmationRequiredCount,
    ].every(
      (count) =>
        typeof count === 'number' &&
        Number.isSafeInteger(count) &&
        count >= 0,
    ) ||
    !Array.isArray(item.notices) ||
    !Array.isArray(item.referenceConfirmationItems) ||
    !item.referenceConfirmationItems.every(isDocumentApprovalRecord) ||
    !Array.isArray(item.finalConfirmationItems) ||
    !item.finalConfirmationItems.every(isDocumentApprovalRecord)
  ) {
    throw new Error('전자결재 요약 응답을 확인할 수 없습니다.');
  }
  return item as DocumentApprovalSummary;
}

export async function confirmDocumentReference(
  electronicApprovalId: number,
): Promise<{
  electronicApprovalId: number;
  actionStatus: 'CONFIRMED';
  actionAt: string;
}> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const response = await apiPost<{ item?: unknown }>(
    `${APPROVAL_API}/${electronicApprovalId}/reference-confirmation`,
    {},
  );
  const item = response.item;
  if (
    !isObject(item) ||
    item.electronicApprovalId !== electronicApprovalId ||
    item.actionStatus !== 'CONFIRMED' ||
    typeof item.actionAt !== 'string' ||
    !item.actionAt.trim() ||
    !Number.isFinite(Date.parse(item.actionAt))
  ) {
    throw new Error('참조 확인 응답을 확인할 수 없습니다.');
  }
  return {
    electronicApprovalId,
    actionStatus: 'CONFIRMED',
    actionAt: item.actionAt,
  };
}

export async function confirmDocumentFinalConfirmation(
  electronicApprovalId: number,
): Promise<{
  electronicApprovalId: number;
  actionStatus: 'CONFIRMED';
  actionAt: string;
}> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const response = await apiPost<{ item?: unknown }>(
    `${APPROVAL_API}/${electronicApprovalId}/final-confirmation`,
    {},
  );
  const item = response.item;
  if (
    !isObject(item) ||
    item.electronicApprovalId !== electronicApprovalId ||
    item.actionStatus !== 'CONFIRMED' ||
    typeof item.actionAt !== 'string' ||
    !item.actionAt.trim() ||
    !Number.isFinite(Date.parse(item.actionAt))
  ) {
    throw new Error('최종확인 응답을 확인할 수 없습니다.');
  }
  return {
    electronicApprovalId,
    actionStatus: 'CONFIRMED',
    actionAt: item.actionAt,
  };
}

export async function addDocumentReferences(
  electronicApprovalId: number,
  participantUserIds: string[],
): Promise<DocumentApprovalReferenceAddResult> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  if (
    !Array.isArray(participantUserIds) ||
    participantUserIds.length === 0 ||
    !participantUserIds.every(
      (userId) => typeof userId === 'string' && userId.trim().length > 0,
    )
  ) {
    throw new Error('추가할 참조자를 선택해 주세요.');
  }
  const normalizedUserIds = participantUserIds.map((userId) => userId.trim());
  if (new Set(normalizedUserIds).size !== normalizedUserIds.length) {
    throw new Error('중복된 참조자가 포함되어 있습니다.');
  }

  const response = await apiPost<{ item?: unknown }>(
    `${APPROVAL_API}/${electronicApprovalId}/references`,
    { participantUserIds: normalizedUserIds },
  );
  const item = response.item;
  if (!isObject(item)) {
    throw new Error('참조자 추가 응답을 확인할 수 없습니다.');
  }
  const responseId = item.electronicApprovalId;
  const addedCount = item.addedCount;
  if (
    responseId !== electronicApprovalId ||
    typeof addedCount !== 'number' ||
    !Number.isSafeInteger(addedCount) ||
    addedCount < 0 ||
    addedCount > normalizedUserIds.length
  ) {
    throw new Error('참조자 추가 응답을 확인할 수 없습니다.');
  }
  return { electronicApprovalId, addedCount };
}

export async function getDocumentApprovalDetail(
  electronicApprovalId: number,
): Promise<DocumentApprovalDetail> {
  const response = await apiGet<{ item?: DocumentApprovalDetail }>(
    `${APPROVAL_API}/documents/${electronicApprovalId}`,
  );
  const item = response.item;
  if (
    !isObject(item) ||
    item.electronicApprovalId !== electronicApprovalId ||
    !isDocumentNo(item.documentNo) ||
    typeof item.title !== 'string' ||
    typeof item.contentsHtml !== 'string' ||
    !Number.isSafeInteger(item.viewCount) ||
    item.viewCount < 0 ||
    typeof item.isDrafter !== 'boolean' ||
    !Array.isArray(item.approvalLines) ||
    !Array.isArray(item.attachments) ||
    !Array.isArray(item.systemEvents)
  ) {
    throw new Error('전자결재 상세 응답을 확인할 수 없습니다.');
  }
  return item;
}

export async function deleteDocumentApproval(electronicApprovalId: number): Promise<void> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  await apiDelete(`${APPROVAL_API}/${electronicApprovalId}`);
}

export async function listApprovalComments(
  electronicApprovalId: number,
  options: { limit?: number; beforeCommentId?: number } = {},
): Promise<DocumentApprovalCommentPage> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const limit = options.limit ?? 3;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new Error('댓글 조회 건수가 올바르지 않습니다.');
  }
  if (options.beforeCommentId !== undefined) {
    requireApprovalId(options.beforeCommentId, '이전 댓글 ID');
  }
  const query = new URLSearchParams({ limit: String(limit) });
  if (options.beforeCommentId !== undefined) {
    query.set('beforeCommentId', String(options.beforeCommentId));
  }
  const response = await apiGet<{
    resultList?: DocumentApprovalComment[];
    comments?: DocumentApprovalComment[];
    systemEvents?: DocumentApprovalPageSystemEvent[];
    hasPrevious?: boolean;
    nextBeforeCommentId: number | null;
    resultCnt?: number;
  }>(`${APPROVAL_API}/${electronicApprovalId}/comments?${query.toString()}`);
  const comments = response.comments ?? response.resultList;
  const systemEvents = response.systemEvents;
  if (
    !Array.isArray(comments) ||
    !comments.every((comment) => isApprovalComment(comment, electronicApprovalId)) ||
    !Array.isArray(systemEvents) ||
    !systemEvents.every((event) =>
      isApprovalPageSystemEvent(event, electronicApprovalId),
    ) ||
    typeof response.hasPrevious !== 'boolean' ||
    !(response.nextBeforeCommentId === null ||
      (Number.isSafeInteger(response.nextBeforeCommentId) && Number(response.nextBeforeCommentId) > 0)) ||
    typeof response.resultCnt !== 'number' ||
    !Number.isSafeInteger(response.resultCnt) ||
    Number(response.resultCnt) < 0
  ) {
    throw new Error('전자결재 댓글 응답을 확인할 수 없습니다.');
  }
  return {
    comments,
    systemEvents,
    hasPrevious: response.hasPrevious,
    nextBeforeCommentId: response.nextBeforeCommentId,
    resultCnt: response.resultCnt,
  };
}

export async function listApprovalCommentMentionUserIds(
  electronicApprovalId: number,
): Promise<number[]> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const response = await apiGet<{ resultList?: unknown[] }>(
    `${APPROVAL_API}/${electronicApprovalId}/comments/mention-users`,
  );
  return (response.resultList ?? []).flatMap((value) => {
    const userId = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
    return Number.isSafeInteger(userId) && userId > 0 ? [userId] : [];
  });
}

export async function createApprovalComment(
  electronicApprovalId: number,
  content: string,
  parentCommentId?: number,
  mentionedUserIds: number[] = [],
  mentionAll = false,
): Promise<DocumentApprovalComment> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  if (parentCommentId !== undefined) requireApprovalId(parentCommentId, '상위 댓글 ID');
  if (mentionedUserIds.some((userId) => !Number.isSafeInteger(userId) || userId <= 0)) {
    throw new Error('멘션 사용자 정보가 올바르지 않습니다.');
  }
  const response = await apiPost<{ item?: DocumentApprovalComment }>(
    `${APPROVAL_API}/${electronicApprovalId}/comments`,
    {
      content,
      ...(parentCommentId === undefined ? {} : { parentCommentId }),
      mentionedUserIds,
      mentionAll,
    },
  );
  if (!isApprovalComment(response.item, electronicApprovalId)) {
    throw new Error('전자결재 댓글 등록 결과를 확인할 수 없습니다.');
  }
  return response.item;
}

export async function updateApprovalComment(
  electronicApprovalId: number,
  commentId: number,
  content: string,
  mentionedUserIds?: number[],
  mentionAll?: boolean,
): Promise<DocumentApprovalComment> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  requireApprovalId(commentId, '댓글 ID');
  const response = await apiPut<{ item?: DocumentApprovalComment }>(
    `${APPROVAL_API}/${electronicApprovalId}/comments/${commentId}`,
    { content, ...(mentionedUserIds === undefined ? {} : { mentionedUserIds, mentionAll }) },
  );
  if (!isApprovalComment(response.item, electronicApprovalId)) {
    throw new Error('전자결재 댓글 수정 결과를 확인할 수 없습니다.');
  }
  return response.item;
}

export async function deleteApprovalComment(
  electronicApprovalId: number,
  commentId: number | string,
): Promise<void> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericCommentId = Number(commentId);
  requireApprovalId(numericCommentId, '댓글 ID');
  await apiDelete(`${APPROVAL_API}/${electronicApprovalId}/comments/${numericCommentId}`);
}

export async function listApprovalCommentAttachments(
  electronicApprovalId: number,
  commentId: number | string,
): Promise<DocumentApprovalCommentAttachment[]> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericCommentId = Number(commentId);
  requireApprovalId(numericCommentId, '댓글 ID');
  const response = await apiGet<{ resultList?: DocumentApprovalCommentAttachment[] }>(
    `${APPROVAL_API}/${electronicApprovalId}/comments/${numericCommentId}/attachments`,
  );
  if (!Array.isArray(response.resultList) || !response.resultList.every(validateCommentAttachment)) {
    throw new Error('댓글 첨부파일 목록 응답을 확인할 수 없습니다.');
  }
  return response.resultList;
}

export async function uploadApprovalCommentAttachment(
  electronicApprovalId: number,
  commentId: number | string,
  file: File,
): Promise<DocumentApprovalCommentAttachment> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericCommentId = Number(commentId);
  requireApprovalId(numericCommentId, '댓글 ID');
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiPostFormData<{ item?: DocumentApprovalCommentAttachment }>(
    `${APPROVAL_API}/${electronicApprovalId}/comments/${numericCommentId}/attachments`,
    formData,
  );
  if (!validateCommentAttachment(response.item)) {
    throw new UnknownAttachmentUploadOutcomeError();
  }
  return {
    fileId: response.item.fileId,
    fileName: response.item.fileName ?? file.name,
    fileSize: response.item.fileSize ?? file.size,
    mimeType: response.item.mimeType,
  };
}

export async function downloadApprovalCommentAttachment(
  electronicApprovalId: number,
  commentId: number | string,
  fileId: number | string,
  fileName?: string,
): Promise<void> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericCommentId = Number(commentId);
  const numericFileId = Number(fileId);
  requireApprovalId(numericCommentId, '댓글 ID');
  requireApprovalId(numericFileId, '첨부파일 ID');
  await apiDownload(
    `${APPROVAL_API}/${electronicApprovalId}/comments/${numericCommentId}/attachments/${numericFileId}/download`,
    fileName,
  );
}

export async function fetchApprovalCommentAttachmentBlob(
  electronicApprovalId: number,
  commentId: number | string,
  fileId: number | string,
): Promise<Blob> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericCommentId = Number(commentId);
  const numericFileId = Number(fileId);
  requireApprovalId(numericCommentId, '댓글 ID');
  requireApprovalId(numericFileId, '첨부파일 ID');
  return apiGetBlob(
    `${APPROVAL_API}/${electronicApprovalId}/comments/${numericCommentId}/attachments/${numericFileId}/download`,
  );
}

export async function fetchApprovalEmbeddedImageBlob(
  electronicApprovalId: number,
  fileId: number | string,
): Promise<Blob> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericFileId = Number(fileId);
  requireApprovalId(numericFileId, '이미지 ID');
  return apiGetBlob(
    `${APPROVAL_API}/${electronicApprovalId}/embedded-images/${numericFileId}`,
  );
}

export async function deleteApprovalCommentAttachment(
  electronicApprovalId: number,
  commentId: number | string,
  fileId: number | string,
): Promise<void> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericCommentId = Number(commentId);
  const numericFileId = Number(fileId);
  requireApprovalId(numericCommentId, '댓글 ID');
  requireApprovalId(numericFileId, '첨부파일 ID');
  await apiDelete(
    `${APPROVAL_API}/${electronicApprovalId}/comments/${numericCommentId}/attachments/${numericFileId}`,
  );
}

export async function processDocumentApprovalAction(
  electronicApprovalId: number,
  request: DocumentApprovalActionRequest,
): Promise<{ electronicApprovalId: number; documentStatus: string }> {
  const response = await apiPost<{
    item?: { electronicApprovalId?: number; documentStatus?: string };
  }>(`${APPROVAL_API}/${electronicApprovalId}/actions`, request);
  const item = response.item;
  if (
    !item ||
    item.electronicApprovalId !== electronicApprovalId ||
    !isWorkflowStatus(item.documentStatus)
  ) {
    throw new Error('결재 처리 응답을 확인할 수 없습니다.');
  }
  return {
    electronicApprovalId: item.electronicApprovalId,
    documentStatus: item.documentStatus,
  };
}

export async function cancelDocumentSubmission(
  electronicApprovalId: number,
): Promise<DocumentApprovalDraftResponse> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const response = await apiPost<{ item?: DocumentApprovalDraftResponse }>(
    `${APPROVAL_API}/${electronicApprovalId}/submission-cancellation`,
    undefined,
  );
  const item = response.item;
  if (
    !item ||
    item.electronicApprovalId !== electronicApprovalId ||
    item.documentStatus !== 'DRAFT'
  ) {
    throw new Error('상신 취소 응답을 확인할 수 없습니다.');
  }
  return item;
}

export async function cancelDocumentApproval(
  electronicApprovalId: number,
): Promise<DocumentApprovalDraftResponse> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const response = await apiPost<{ item?: DocumentApprovalDraftResponse }>(
    `${APPROVAL_API}/${electronicApprovalId}/approval-cancellation`,
    undefined,
  );
  const item = response.item;
  if (
    !item ||
    item.electronicApprovalId !== electronicApprovalId ||
    (item.documentStatus !== 'PENDING' && item.documentStatus !== 'IN_PROGRESS')
  ) {
    throw new Error('승인 취소 응답을 확인할 수 없습니다.');
  }
  return item;
}

export async function uploadDocumentDraftAttachment(
  electronicApprovalId: number,
  file: File,
): Promise<DocumentDraftAttachmentResponse> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiPostFormData<{ item?: DocumentDraftAttachmentResponse }>(
    `${APPROVAL_API}/${electronicApprovalId}/attachments`,
    formData,
  );
  const item = response.item;
  if (!item || !Number.isSafeInteger(item.fileId) || item.fileId <= 0) {
    throw new UnknownAttachmentUploadOutcomeError();
  }
  return {
    fileId: item.fileId,
    fileName: item.fileName ?? file.name,
    fileSize: item.fileSize ?? file.size,
  };
}

export async function uploadDocumentDraftEmbeddedImage(
  file: File,
): Promise<DocumentDraftEmbeddedImageUpload> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await apiPostFormData<{
    item?: {
      uploadToken?: string;
      fileName?: string;
      fileSize?: number;
      mimeType?: string;
      previewUrl?: string;
      objectKey?: string;
    };
  }>(`${APPROVAL_API}/embedded-images/temp`, formData);
  const item = response.item;
  if (
    !item ||
    !item.uploadToken?.trim() ||
    !item.fileName?.trim() ||
    !item.previewUrl?.trim() ||
    !item.objectKey?.trim() ||
    typeof item.fileSize !== 'number' ||
    !Number.isSafeInteger(item.fileSize) ||
    item.fileSize < 0 ||
    !item.mimeType?.trim()
  ) {
    throw new Error('본문 이미지 업로드 결과를 확인할 수 없습니다.');
  }
  return {
    src: item.previewUrl,
    alt: item.fileName,
    fileName: item.fileName,
    uploadToken: item.uploadToken,
    fileSize: item.fileSize,
    mimeType: item.mimeType,
    objectKey: item.objectKey,
  };
}

export async function deleteDocumentDraftEmbeddedImage(
  uploadToken: string,
  fileName: string,
): Promise<void> {
  const query = new URLSearchParams({ fileName });
  await apiDelete(
    `${APPROVAL_API}/embedded-images/temp/${encodeURIComponent(uploadToken)}?${query.toString()}`,
  );
}

export async function listDocumentDraftAttachments(
  electronicApprovalId: number,
): Promise<DocumentDraftAttachmentResponse[]> {
  const response = await apiGet<{ resultList?: DocumentDraftAttachmentResponse[] }>(
    `${APPROVAL_API}/${electronicApprovalId}/attachments`,
  );
  if (!Array.isArray(response.resultList)) {
    throw new Error('첨부 목록 응답을 확인할 수 없습니다.');
  }
  return response.resultList;
}

export async function downloadDocumentApprovalAttachment(
  electronicApprovalId: number,
  fileId: number | string,
  fileName?: string,
): Promise<void> {
  requireApprovalId(electronicApprovalId, '문서 ID');
  const numericFileId = Number(fileId);
  requireApprovalId(numericFileId, '첨부파일 ID');
  await apiDownload(
    `${APPROVAL_API}/${electronicApprovalId}/attachments/${numericFileId}/download`,
    fileName,
  );
}

export async function deleteDocumentDraftAttachment(
  electronicApprovalId: number,
  fileId: number,
): Promise<void> {
  await apiDelete(`${APPROVAL_API}/${electronicApprovalId}/attachments/${fileId}`);
}
