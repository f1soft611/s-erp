import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/shared/components/rich-text-editor/RichTextEditor', () => ({
  RichTextEditor: () => <textarea aria-label="글 내용" />,
  RichTextEditorToolbar: () => null,
}));
vi.mock('../src/shared/components/employee-picker', () => ({
  EmployeePickerDialog: ({ open, onChange }: Record<string, any>) =>
    open ? (
      <button type="button" onClick={() => onChange({ userId: 77, userNm: '새사원', departmentId: 5, departmentNm: '영업' })}>
        사원 선택 대체
      </button>
    ) : null,
}));
const apiPut = vi.hoisted(() => vi.fn());
vi.mock('../src/shared/services/apiClient', async (original) => ({ ...(await original<object>()), apiPut }));
vi.mock('../src/shared/components/department-picker', () => ({ DepartmentPickerDialog: () => null }));

import { PostComposerDialog } from '../src/pages/groupware/community/workspace/components/PostComposerDialog';
import { RoomSettingsDialog } from '../src/pages/groupware/community/workspace/components/RoomSettingsDialog';
import { WorkspaceFeedPost } from '../src/pages/groupware/community/workspace/components/WorkspaceFeedPost';
import { changedValues, fieldText, pickUser } from '../src/pages/groupware/community/workspace/data/roomFields';
import { saveRoom } from '../src/pages/groupware/community/workspace/services/workspace.service';
import type { WorkspaceField, WorkspacePost, WorkspaceRoom } from '../src/pages/groupware/community/workspace/types/workspace.types';

const field = (key: string, type: WorkspaceField['type'], name: string, extra: Partial<WorkspaceField> = {}): WorkspaceField => ({
  key, columnId: Number(key.slice(1)), name, type, required: false, bulkEdit: false, options: [], autoFromKey: '', ...extra,
});
const fields = [
  field('f1', 'TEXT', '업체', { required: true }),
  field('f2', 'USER', '담당자'),
  field('f3', 'DEPARTMENT', '부서'),
  field('f4', 'SELECT', '구분', { options: [{ id: 'o1', name: '정기' }] }),
  field('f5', 'NUMBER', '진행률'),
];
const room: WorkspaceRoom = {
  id: '7', name: '정비', defaultView: 'feed', columns: [{ id: '1', name: '대기' }], groups: [], myLevel: 'write', fields,
};
const post: WorkspacePost = {
  id: '3', roomId: '7', title: '엔진 점검', body: '', authorId: 'other', authorName: '김작성', createdAt: '2027-01-01T09:00:00',
  updatedAt: '2027-01-01T09:00:00.000001', columnId: '1', attachments: [], comments: [],
  values: { f1: '가상사', f2: 77, f4: 'o1' }, labels: { f2: '새사원' },
};
const noop = () => undefined;

const feed = (overrides: Partial<Parameters<typeof WorkspaceFeedPost>[0]> = {}) =>
  render(
    <WorkspaceFeedPost room={room} post={post} currentUserId="me" canWrite onAddComment={noop} onEditComment={noop}
      onDeleteComment={noop} onDownloadAttachment={noop} onEditPost={noop} onDeletePost={noop} {...overrides} />,
  );

describe('방 항목 값', () => {
  it('선택·사용자 값은 이름으로 보이고 빈 값은 빈 글자다', () => {
    expect(fields.map((item) => fieldText(item, post.values!, post.labels!))).toEqual(['가상사', '새사원', '', '정기', '']);
  });

  it('바꾼 값만 보내고 지운 값은 null, 숫자는 자릿수를 지키려고 입력한 글자로 보낸다', () => {
    expect(changedValues(fields, { f1: '가', f2: 77 }, { f1: '가', f2: '', f5: '123456789012.345678' })).toEqual({
      f2: null, f5: '123456789012.345678',
    });
  });

  it('사용자를 고르면 기준이 되는 부서 항목도 채운다', () => {
    expect(pickUser(fields, 'f2', { userId: 77, userNm: '새사원', departmentId: 5, departmentNm: '영업' })).toEqual({
      values: { f2: 77, f3: 5 }, labels: { f2: '새사원', f3: '영업' },
    });
  });
});

describe('글 카드의 항목과 더보기', () => {
  it('값이 있는 항목만 보인다', () => {
    feed();
    const list = screen.getByTestId('workspace-post-fields');
    expect(list.textContent).toBe('업체가상사담당자새사원구분정기');
  });

  it('남의 글: 항목이 있는 방의 작성 권한자는 수정만, 방 관리자는 삭제도 가능하다', () => {
    const view = feed();
    fireEvent.click(screen.getByRole('button', { name: '글 더보기' }));
    expect(screen.getByRole('menuitem', { name: '글 수정' })).toBeDefined();
    expect(screen.queryByRole('menuitem', { name: '삭제' })).toBeNull();
    view.unmount();
    feed({ room: { ...room, myLevel: 'admin' } });
    fireEvent.click(screen.getByRole('button', { name: '글 더보기' }));
    expect(screen.getByRole('menuitem', { name: '삭제' })).toBeDefined();
  });

  it('항목이 없는 방의 남의 글은 수정할 수 없다', () => {
    feed({ room: { ...room, fields: [] } });
    fireEvent.click(screen.getByRole('button', { name: '글 더보기' }));
    expect(screen.queryByRole('menuitem', { name: '글 수정' })).toBeNull();
  });
});

describe('작성 창의 항목', () => {
  it('진행률 항목은 막대나 숫자 상자로 넣는다', () => {
    const progress = { ...room, fields: [{ ...room.fields![0], key: 'f9', fieldId: 9, name: '진행률', type: 'PROGRESS' as const, required: false }] };
    render(<PostComposerDialog open room={progress} onClose={noop} onSubmit={async () => {}} />);
    const input = screen.getByRole('textbox', { name: '진행률' }) as HTMLInputElement;
    const slider = screen.getByRole('slider', { name: '진행률 막대' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '35' } });
    expect(slider.value).toBe('35');
    fireEvent.change(slider, { target: { value: '60' } });
    expect(input.value).toBe('60');
  });

  it('새 글은 입력한 항목 값을 함께 보내고, 사용자를 고르면 부서가 채워진다', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PostComposerDialog open room={room} onClose={noop} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByRole('textbox', { name: /^제목/ }), { target: { value: '새 건' } });
    fireEvent.change(screen.getByRole('textbox', { name: /^업체/ }), { target: { value: '나' } });
    fireEvent.click(screen.getByRole('textbox', { name: /^담당자/ }));
    fireEvent.click(screen.getByRole('button', { name: '사원 선택 대체' }));
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].values).toEqual({ f1: '나', f2: 77, f3: 5 });
    expect(onSubmit.mock.calls[0][0].updatedAt).toBeUndefined();
  });

  it('작성자가 아니면 제목·본문은 잠기고 바꾼 값과 수정 시각만 보낸다', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PostComposerDialog open room={room} post={post} fieldsOnly onClose={noop} onSubmit={onSubmit} />);
    expect((screen.getByRole('textbox', { name: /^제목/ }) as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole('textbox', { name: '글 내용' })).toBeNull();
    expect(screen.queryByRole('button', { name: '첨부 링크' })).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: /^업체/ }), { target: { value: '다' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ values: { f1: '다' }, updatedAt: post.updatedAt, files: [] });
  });
});

describe('저장 실패 뒤의 수정 창', () => {
  it('목록이 다시 불려 글이 바뀌어도 입력과 오류가 남고, 창을 열 때의 수정 시각을 보낸다', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('다른 사용자가 먼저 수정했습니다. 다시 열어 주세요.'));
    const view = render(<PostComposerDialog open room={room} post={post} onClose={noop} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByRole('textbox', { name: /^업체/ }), { target: { value: '내 입력' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await screen.findByText(/먼저 수정했습니다/);
    view.rerender(
      <PostComposerDialog open room={{ ...room }} post={{ ...post, updatedAt: '2027-01-01T10:00:00.000000' }} onClose={noop} onSubmit={onSubmit} />,
    );
    expect((screen.getByRole('textbox', { name: /^업체/ }) as HTMLInputElement).value).toBe('내 입력');
    expect(screen.getByText(/먼저 수정했습니다/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
    expect(onSubmit.mock.calls[1][0].updatedAt).toBe(post.updatedAt);
  });
});

describe('방 설정의 항목', () => {
  it('항목을 추가해 담당자로 지정하고 저장한다', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<RoomSettingsDialog open room={{ ...room, fields: [] }} defaultMember={null} onClose={noop} onSave={onSave} />);
    fireEvent.click(screen.getByRole('tab', { name: /^항목/ }));
    fireEvent.click(screen.getByRole('button', { name: '항목 추가' }));
    fireEvent.change(screen.getByRole('textbox', { name: '항목 1 이름' }), { target: { value: '담당자' } });
    fireEvent.change(screen.getByRole('combobox', { name: '항목 1 종류' }), { target: { value: 'USER' } });
    const assignee = screen.getByRole('combobox', { name: '담당자 항목' });
    fireEvent.change(assignee, { target: { value: (assignee as HTMLSelectElement).options[1].value } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const saved = onSave.mock.calls[0][0] as WorkspaceRoom;
    expect(saved.fields).toHaveLength(1);
    expect(saved.assigneeFieldKey).toBe(saved.fields![0].key);
  });

  it('저장 요청에는 항목과 지정 위치를 담는다', async () => {
    apiPut.mockResolvedValue({ item: { roomId: 7, name: '정비', defaultView: 'feed' } });
    await saveRoom({ ...room, assigneeFieldKey: 'f2', progressFieldKey: 'f5', startFieldKey: 'f1' });
    const body = apiPut.mock.calls[0][1];
    expect(body.fields.map((item: { fieldId: number }) => item.fieldId)).toEqual([1, 2, 3, 4, 5]);
    expect(body).toMatchObject({ assigneeFieldIndex: 1, progressFieldIndex: 4, startFieldIndex: null, endFieldIndex: null });
  });
});
