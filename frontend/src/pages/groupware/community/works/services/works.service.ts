import { toChangeHistoryResult } from '../../../../../shared/services/changeHistory.service';
import { apiDelete, apiGet, apiPost, apiPut } from '../../../../../shared/services/apiClient';
import type { WorkspaceGroup } from '../../workspace/types/workspace.types';
import type {
  WorksApp,
  WorksAppSave,
  WorksAppSummary,
  WorksChart,
  WorksChartSpec,
  WorksRowBatch,
  WorksRowPage,
  WorksRowQuery,
} from '../types/works.types';
import type { WorksImportRow } from '../types/works.types';

const API = '/api/v1/groupware/works/apps';
export const WORKS_PAGE_SIZE = 100;

// 서버는 구성원을 { type: 'USER'|'DEPARTMENT', id } 로 주고받고, 화면(권한 그룹 표)은 협업방과 같은 형태를 쓴다.
type MemberApi = { type: 'USER' | 'DEPARTMENT'; id: number; name?: string };
type GroupApi = { groupId?: number; name: string; level: WorkspaceGroup['level']; members: MemberApi[] };

const toGroup = (group: GroupApi, index: number): WorkspaceGroup => ({
  id: String(group.groupId ?? `g${index}`),
  name: group.name,
  level: group.level,
  members: group.members.map((member) =>
    member.type === 'USER'
      ? { kind: 'user', userId: String(member.id), name: member.name ?? '' }
      : { kind: 'department', departmentId: String(member.id), name: member.name ?? '' },
  ),
});

const toGroupApi = (group: WorkspaceGroup): GroupApi => ({
  name: group.name,
  level: group.level,
  members: group.members.map((member) =>
    member.kind === 'user' ? { type: 'USER', id: Number(member.userId) } : { type: 'DEPARTMENT', id: Number(member.departmentId) },
  ),
});

const toApp = (item: Omit<WorksApp, 'groups'> & { groups: GroupApi[] }): WorksApp => ({
  ...item,
  groups: item.groups.map(toGroup),
});

export async function getWorksRowHistory(appId: number, rowId: number, page: number, size: number) {
  return toChangeHistoryResult(await apiGet(`${API}/${appId}/rows/${rowId}/history?page=${page}&size=${size}`));
}

export async function importRows(appId: number, rows: WorksImportRow[]): Promise<number> {
  return (await apiPost<{ count: number }>(`${API}/${appId}/rows/import`, { rows })).count;
}

export async function fetchApps(): Promise<WorksAppSummary[]> {
  return (await apiGet<{ items?: WorksAppSummary[] }>(API)).items ?? [];
}

export async function fetchApp(appId: number): Promise<WorksApp> {
  return toApp((await apiGet<{ item: Parameters<typeof toApp>[0] }>(`${API}/${appId}`)).item);
}

export async function saveApp(request: WorksAppSave, appId?: number): Promise<WorksApp> {
  const body = { ...request, groups: request.groups.map(toGroupApi) };
  const result =
    appId === undefined
      ? await apiPost<{ item: Parameters<typeof toApp>[0] }>(API, body)
      : await apiPut<{ item: Parameters<typeof toApp>[0] }>(`${API}/${appId}`, body);
  return toApp(result.item);
}

export async function deleteApp(appId: number): Promise<void> {
  await apiDelete(`${API}/${appId}`);
}

/** 행 조회와 차트가 같은 조건을 보낸다. */
function addConditions(params: URLSearchParams, query: WorksRowQuery) {
  if (query.keyword) params.set('keyword', query.keyword);
  if (query.createdFrom) params.set('createdFrom', query.createdFrom);
  if (query.createdTo) params.set('createdTo', query.createdTo);
  if (query.filters?.length) params.set('filters', JSON.stringify(query.filters));
  return params;
}

export async function fetchRows(appId: number, query: WorksRowQuery, size = WORKS_PAGE_SIZE): Promise<WorksRowPage> {
  const params = addConditions(new URLSearchParams({ page: String(query.page), size: String(size) }), query);
  return apiGet<WorksRowPage>(`${API}/${appId}/rows?${params.toString()}`);
}

export async function fetchCharts(appId: number, query: WorksRowQuery): Promise<{ saved: boolean; items: WorksChart[] }> {
  const params = addConditions(new URLSearchParams(), query);
  return apiGet(`${API}/${appId}/charts?${params.toString()}`);
}

export async function saveCharts(appId: number, items: WorksChartSpec[]): Promise<void> {
  await apiPut(`${API}/${appId}/charts`, { items });
}

export async function resetCharts(appId: number): Promise<void> {
  await apiDelete(`${API}/${appId}/charts`);
}

export async function saveRows(appId: number, batch: WorksRowBatch): Promise<void> {
  await apiPost(`${API}/${appId}/rows/batch`, batch);
}
