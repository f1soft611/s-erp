import type { WorkspaceGroup, WorkspaceLevel } from '../../workspace/types/workspace.types';

export type WorksColumnType = 'TEXT' | 'NUMBER' | 'PROGRESS' | 'DATE' | 'SELECT' | 'USER' | 'DEPARTMENT';

export type WorksOption = { id: string; name: string };

export type WorksColumn = {
  columnId: number;
  name: string;
  type: WorksColumnType;
  required: boolean;
  bulkEdit: boolean;
  options: WorksOption[];
  autoFromColumnId: number | null;
};

export type WorksAppSummary = { appId: number; name: string; myLevel: WorkspaceLevel };

export type WorksApp = WorksAppSummary & { updatedAt: string; columns: WorksColumn[]; groups: WorkspaceGroup[];
  notify?: boolean; assigneeColumnId?: number | null };

export type WorksColumnDraft = {
  columnId?: number;
  name: string;
  type: WorksColumnType;
  required: boolean;
  bulkEdit: boolean;
  options: WorksOption[];
  /** columns 배열에서 자동 입력 기준 컬럼의 위치. 없으면 지정하지 않는다. */
  autoFromIndex?: number | null;
};

export type WorksAppSave = {
  name: string;
  updatedAt?: string;
  columns: WorksColumnDraft[];
  groups: WorkspaceGroup[];
  notify?: boolean;
  /** 알림 담당자 컬럼의 columns 배열 위치. */
  assigneeColumnIndex?: number | null;
};

export type WorksRow = {
  rowId: number;
  updatedAt: string;
  createdByName?: string;
  createdAt?: string;
  values: Record<string, unknown>;
  labels: Record<string, string>;
};

export type WorksRowPage = { items: WorksRow[]; total: number; page: number; size: number };

/** 컬럼별 상세검색 조건. 종류에 따라 value, values, from·to 중 하나를 쓴다. */
export type WorksFilter = { columnId: number; value?: string; values?: string[]; from?: string; to?: string };

export type WorksRowQuery = { page: number; keyword?: string; createdFrom?: string; createdTo?: string; filters?: WorksFilter[] };

export type WorksChartType = 'BAR' | 'DONUT' | 'COLUMN';

export type WorksChartSpec = {
  groupColumnId: number;
  measure: 'COUNT' | 'SUM';
  sumColumnId: number | null;
  type: WorksChartType;
};

export type WorksChartPoint = { key: string | null; label: string; value: number };

export type WorksChart = WorksChartSpec & { data?: WorksChartPoint[] };

export type WorksImportRow = { rowNumber: number; values: Record<string, string> };

export type WorksGridRow = { id: string; rowId?: number; updatedAt?: string; [key: string]: unknown };

export type WorksRowBatch = {
  created: { values: Record<string, unknown> }[];
  updated: { rowId: number; updatedAt: string; values: Record<string, unknown> }[];
  deleted: { rowId: number; updatedAt: string }[];
};
