import { describe, expect, it } from 'vitest';
import { toSheetBatch, toSheetConditions, toSheetDefinition, toSheetRows, toSheetSearchFields } from '../src/pages/groupware/community/workspace/data/roomSheet';
import type { WorkspaceRoom } from '../src/pages/groupware/community/workspace/types/workspace.types';

const room: WorkspaceRoom = {
  id: '10', name: '클레임', defaultView: 'kanban', columns: [{ id: '3', name: '접수' }], groups: [],
  fields: [{ key: 'f1', columnId: 1, name: '수량', type: 'NUMBER', required: false, bulkEdit: false, autoFromKey: '', options: [] }],
};
const post = {
  id: '5', roomId: '10', title: '제목', body: '<p>본문</p>', authorId: 'kim', authorName: '김', authorProfileImage: null,
  createdAt: '2027-01-01T09:00:00', updatedAt: '2027-01-02T10:20:00.000001', lastModifiedByName: '이', columnId: '3',
  values: { f1: 10 }, labels: {}, attachments: [], comments: [],
};

describe('방 표 변환', () => {
  it('제목·상태·항목 순의 열을 만든다', () => {
    expect(toSheetDefinition(room).map((column) => column.name)).toEqual(['제목', '상태', '수량']);
  });

  it('글의 값을 행으로 옮기고, 내 글만 제목을 고칠 수 있게 표시한다', () => {
    const [row] = toSheetRows([post], room, 'lee');
    expect(row).toMatchObject({ rowId: 5, mine: false, c0: '제목', 'c-1': '3', c1: 10 });
  });

  it('상세검색은 등록일·상태·항목이고, 채운 값만 조건이 된다', () => {
    expect(toSheetSearchFields(room).map((field) => field.label)).toEqual(['등록일', '상태', '수량 최소', '수량 최대']);
    expect(toSheetConditions(room, { created: { from: '2026-12-01', to: '2026-12-31' }, 'c-1': '3', c1_from: '5' })).toEqual({
      createdFrom: '2026-12-01', createdTo: '2026-12-31', statusIds: '3', filters: [{ columnId: 1, from: '5' }],
    });
  });

  it('저장 요청에는 글 번호·조회 시점과 값을 담고 숫자는 글자로 보낸다', () => {
    const [row] = toSheetRows([post], room, 'kim');
    const batch = toSheetBatch({ insertedRows: [{ id: 'n', c0: ' 새 글 ', 'c-1': '', c1: '' }], updatedRows: [row], deletedRows: [row] }, room);
    expect(batch.created).toEqual([{ title: '새 글', columnId: null, values: { f1: null } }]);
    expect(batch.updated).toEqual([{ postId: 5, updatedAt: post.updatedAt, title: '제목', columnId: 3, values: { f1: '10' } }]);
    expect(batch.deleted).toEqual([{ postId: 5, updatedAt: post.updatedAt }]);
  });
});
