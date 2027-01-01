import type { F1GridChanges } from '@f1soft/f1-grid';
import type { PageSearchFieldValue } from '../../../../../shared/components/page-search/searchFields';
import { toFilters, toSearchFields } from '../../works/data/worksSearch';
import type { WorksColumn, WorksGridRow } from '../../works/types/works.types';
import type { SheetBatch, WorkspacePost, WorkspaceRoom } from '../types/workspace.types';

// 업무 표의 그리드를 그대로 쓰기 위해 제목·상태도 컬럼으로 만든다. 항목의 컬럼 번호는 fieldId(1부터)라 겹치지 않는다.
export const TITLE_COLUMN_ID = 0;
export const STATUS_COLUMN_ID = -1;
const TITLE_KEY = `c${TITLE_COLUMN_ID}`;
export const STATUS_KEY = `c${STATUS_COLUMN_ID}`;

const column = (columnId: number, name: string, type: WorksColumn['type'], extra: Partial<WorksColumn> = {}): WorksColumn => ({
  columnId, name, type, required: false, bulkEdit: false, options: [], autoFromColumnId: null, ...extra,
});

export function toSheetDefinition(room: WorkspaceRoom): WorksColumn[] {
  const fields = (room.fields ?? []).map((field) =>
    column(field.columnId as number, field.name, field.type, {
      required: field.required,
      bulkEdit: field.bulkEdit,
      options: field.options,
      autoFromColumnId: field.autoFromKey ? Number(field.autoFromKey.slice(1)) : null,
    }),
  );
  return [
    column(TITLE_COLUMN_ID, '제목', 'TEXT', { required: true }),
    ...(room.columns.length > 0
      ? [column(STATUS_COLUMN_ID, '상태', 'SELECT', { bulkEdit: true, options: room.columns.map(({ id, name }) => ({ id, name })) })]
      : []),
    ...fields,
  ];
}

/** 상세검색 칸. 제목은 검색어로 찾으므로 뺀다. */
export function toSheetSearchFields(room: WorkspaceRoom) {
  return toSearchFields(toSheetDefinition(room).filter((item) => item.columnId !== TITLE_COLUMN_ID));
}

/** 상세검색에 채운 값을 조회 조건으로 바꾼다. */
export function toSheetConditions(room: WorkspaceRoom, values: Record<string, PageSearchFieldValue>) {
  const created = values.created && typeof values.created === 'object' ? values.created : {};
  const status = values[STATUS_KEY];
  const fields = toSheetDefinition(room).filter((item) => item.columnId > TITLE_COLUMN_ID);
  return {
    createdFrom: created.from ?? '',
    createdTo: created.to ?? '',
    filters: toFilters(fields, values) as unknown as Array<Record<string, unknown>>,
    statusIds: typeof status === 'string' ? status : '',
  };
}

export function toSheetRows(posts: WorkspacePost[], room: WorkspaceRoom, userId: string): WorksGridRow[] {
  return posts.map((post) => {
    const row: WorksGridRow = {
      id: post.id,
      rowId: Number(post.id),
      docNo: post.docNo ?? '',
      updatedAt: post.updatedAt,
      mine: post.authorId === userId,
      [TITLE_KEY]: post.title,
      [STATUS_KEY]: post.columnId,
    };
    (room.fields ?? []).forEach((field) => {
      row[`c${field.columnId}`] = post.values?.[field.key] ?? null;
      row[`c${field.columnId}__label`] = post.labels?.[field.key] ?? '';
    });
    return row;
  });
}

const isEmpty = (value: unknown) => value === undefined || value === null || value === '';

function toRow(row: WorksGridRow, room: WorkspaceRoom) {
  const values: Record<string, unknown> = {};
  (room.fields ?? []).forEach((field) => {
    const value = row[`c${field.columnId}`];
    // 숫자는 자릿수를 잃지 않도록 글자로 보낸다.
    values[field.key] = isEmpty(value) ? null : field.type === 'NUMBER' || field.type === 'PROGRESS' ? String(value) : value;
  });
  const status = row[STATUS_KEY];
  return { title: String(row[TITLE_KEY] ?? '').trim(), columnId: isEmpty(status) ? null : Number(status), values };
}

export function toSheetBatch(changes: F1GridChanges<WorksGridRow>, room: WorkspaceRoom): SheetBatch {
  const stamp = (row: WorksGridRow) => ({ postId: row.rowId as number, updatedAt: row.updatedAt as string });
  return {
    created: changes.insertedRows.map((row) => toRow(row, room)),
    updated: changes.updatedRows.map((row) => ({ ...stamp(row), ...toRow(row, room) })),
    deleted: changes.deletedRows.filter((row) => row.rowId !== undefined).map(stamp),
  };
}
