import type { WorksChartPoint, WorksChartSpec, WorksChartType, WorksColumn } from '../types/works.types';

export const MAX_CHARTS = 4;
export const CHART_TYPES: { value: WorksChartType; label: string }[] = [
  { value: 'BAR', label: '가로 막대' },
  { value: 'COLUMN', label: '세로 막대' },
  { value: 'DONUT', label: '도넛' },
];
/** 검증된 범주색(밝은/어두운 배경). 순서를 바꾸지 않는다. 마지막 '기타'는 회색. */
export const SERIES = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23'],
};

export const groupColumns = (columns: WorksColumn[]) => columns.filter((column) => column.type !== 'NUMBER' && column.type !== 'PROGRESS');
export const sumColumns = (columns: WorksColumn[]) => columns.filter((column) => column.type === 'NUMBER');

export function chartTitle(spec: WorksChartSpec, columns: WorksColumn[]): string {
  const find = (id: number | null) => columns.find((column) => column.columnId === id);
  const group = find(spec.groupColumnId);
  const by = group?.type === 'DATE' ? `${group.name} 월별` : `${group?.name ?? ''}별`;
  return `${by} ${spec.measure === 'SUM' ? `${find(spec.sumColumnId)?.name ?? ''} 합계` : '건수'}`;
}

/** 월별은 최근 12개월, 그 밖에는 앞의 몇 개만 두고 나머지를 '기타'로 합친다. */
export function toSlices(data: WorksChartPoint[], type: WorksChartType, monthly: boolean): WorksChartPoint[] {
  if (monthly) return data.slice(-12);
  const limit = type === 'DONUT' ? 6 : 8;
  if (data.length <= limit) return data;
  const rest = data.slice(limit - 1).reduce((sum, point) => sum + point.value, 0);
  return [...data.slice(0, limit - 1), { key: '__etc', label: '기타', value: rest }];
}
