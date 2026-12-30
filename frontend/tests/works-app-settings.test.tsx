import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppSettingsDialog } from '../src/pages/groupware/community/works/components/AppSettingsDialog';

afterEach(cleanup);

const me = { kind: 'user' as const, userId: '7', name: '김담당' };

function open(overrides: Partial<Parameters<typeof AppSettingsDialog>[0]> = {}) {
  const props = { open: true, app: null, defaultMember: me, onClose: vi.fn(), onSave: vi.fn().mockResolvedValue(undefined), ...overrides };
  render(<AppSettingsDialog {...props} />);
  return props;
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('AppSettingsDialog', () => {
  it('saves columns with the auto fill source as a position', async () => {
    const props = open();
    type('표 이름', '정비대장');
    type('컬럼 1 이름', '담당자');
    type('컬럼 1 종류', 'USER');
    click('컬럼 추가');
    type('컬럼 2 이름', '부서');
    type('컬럼 2 종류', 'DEPARTMENT');
    type('컬럼 2 자동 입력 기준', screen.getByRole<HTMLOptionElement>('option', { name: '담당자' }).value);
    click('저장');

    await waitFor(() => expect(props.onSave).toHaveBeenCalled());
    const request = vi.mocked(props.onSave).mock.calls[0][0];
    expect(request.name).toBe('정비대장');
    expect(request.columns).toEqual([
      { name: '담당자', type: 'USER', required: false, bulkEdit: false, options: [], autoFromIndex: null },
      { name: '부서', type: 'DEPARTMENT', required: false, bulkEdit: false, options: [], autoFromIndex: 0 },
    ]);
    expect(request.groups[0]).toMatchObject({ level: 'admin', members: [me] });
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
  });

  it('always has the writer and created time columns, which cannot be taken by name', async () => {
    const props = open();
    expect(screen.getByRole('group', { name: '기본 컬럼' }).textContent).toContain('작성자');
    expect(screen.getByRole('group', { name: '기본 컬럼' }).textContent).toContain('작성일시');
    type('표 이름', '대장');
    type('컬럼 1 이름', '작성자');
    click('저장');
    expect(await screen.findByText('작성자: 작성자·작성일시는 기본 컬럼 이름입니다.')).toBeTruthy();
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it('saves which columns allow bulk input', async () => {
    const props = open();
    type('표 이름', '대장');
    type('컬럼 1 이름', '상태');
    fireEvent.click(screen.getByRole('checkbox', { name: '일괄 입력' }));
    click('저장');
    await waitFor(() => expect(props.onSave).toHaveBeenCalled());
    expect(vi.mocked(props.onSave).mock.calls[0][0].columns[0]).toMatchObject({ bulkEdit: true });
  });

  it('does not save a select column without options', () => {
    const props = open();
    type('표 이름', '대장');
    type('컬럼 1 이름', '구분');
    type('컬럼 1 종류', 'SELECT');
    click('저장');
    expect(props.onSave).not.toHaveBeenCalled();
    expect(screen.getByText('구분: 선택 항목을 1개 이상 입력하세요.')).toBeTruthy();
  });

  it('keeps the window open and shows the server error', async () => {
    const props = open({ onSave: vi.fn().mockRejectedValue(new Error('사용 중인 선택 항목은 삭제할 수 없습니다.')) });
    type('표 이름', '대장');
    type('컬럼 1 이름', '내용');
    click('저장');
    expect(await screen.findByText('사용 중인 선택 항목은 삭제할 수 없습니다.')).toBeTruthy();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('deletes the table only after confirmation', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    open({
      onDelete,
      app: {
        appId: 1, name: '대장', myLevel: 'admin', updatedAt: 't', groups: [],
        columns: [{ columnId: 3, name: '내용', type: 'TEXT', required: true, options: [], autoFromColumnId: null }],
      },
    });
    click('표 삭제');
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: '삭제' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalled());
  });

  it('turns notifications on with an assignee column', async () => {
    const props = open();
    type('표 이름', '대장');
    type('컬럼 1 이름', '내용');
    fireEvent.click(screen.getByRole('switch', { name: '알림 사용' }));
    click('저장');
    expect(await screen.findByText('알림을 받을 담당자 컬럼(사용자)을 지정하세요.')).toBeTruthy();
    expect(props.onSave).not.toHaveBeenCalled();

    click('컬럼 추가');
    type('컬럼 2 이름', '담당');
    type('컬럼 2 종류', 'USER');
    type('담당자 컬럼', screen.getByRole<HTMLOptionElement>('option', { name: '담당' }).value);
    click('저장');
    await waitFor(() => expect(props.onSave).toHaveBeenCalled());
    expect(vi.mocked(props.onSave).mock.calls[0][0]).toMatchObject({
      notify: true, assigneeColumnIndex: 1,
    });
  });

  it('shows the saved assignee column again', async () => {
    const column = (columnId: number, name: string, type: 'USER' | 'TEXT') =>
      ({ columnId, name, type, required: false, bulkEdit: false, options: [], autoFromColumnId: null });
    const props = open({
      app: {
        appId: 1, name: '대장', myLevel: 'admin', updatedAt: 't',
        groups: [{ id: 'g', name: '표 관리자', level: 'admin', members: [me] }],
        notify: true, assigneeColumnId: 4,
        columns: [column(3, '내용', 'TEXT'), column(4, '담당', 'USER')],
      },
    });
    click('저장');
    await waitFor(() => expect(props.onSave).toHaveBeenCalled());
    expect(vi.mocked(props.onSave).mock.calls[0][0]).toMatchObject({
      notify: true, assigneeColumnIndex: 1,
    });
  });
});
