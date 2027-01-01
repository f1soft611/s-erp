import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// 서식 에디터는 jsdom에서 불안정하므로 대체 구현을 쓴다. 실제 에디터는 브라우저 검증에서 확인한다.
vi.mock('../src/shared/components/rich-text-editor/RichTextEditor', async () => {
  const React = await import('react');
  return {
    RichTextEditor: ({ onEditorReady, onContentChange, ariaLabel }: Record<string, any>) => {
      const [value, setValue] = React.useState('');
      const holder = React.useMemo(() => ({ value: '' }), []);
      const api = {
        getHTML: () => (holder.value ? `<p>${holder.value}</p>` : '<p></p>'),
        get isEmpty() {
          return holder.value === '';
        },
        commands: {},
      };
      React.useEffect(() => {
        onEditorReady?.(api);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return (
        <textarea
          aria-label={ariaLabel ?? '본문'}
          value={value}
          onChange={(event) => {
            holder.value = event.target.value;
            setValue(event.target.value);
            onContentChange?.(api);
          }}
        />
      );
    },
    RichTextEditorToolbar: () => null,
  };
});
// 사원·부서 선택 도움창은 서버 조회가 필요하므로 선택 결과만 돌려주는 대체 구현을 쓴다. 실제 도움창은 각자의 테스트가 다룬다.
vi.mock('../src/shared/components/employee-picker', () => ({
  EmployeePickerDialog: ({ selected, onApply }: Record<string, any>) => (
    <div data-testid="employee-picker-stub">
      <span>초기 선택 {(selected as Array<{ userId: number }>).map((item) => item.userId).join(',')}</span>
      <button
        type="button"
        onClick={() =>
          onApply([
            ...selected,
            { userId: 77, userNm: '새사원', departmentId: 5, departmentNm: '영업', positionCode: '', positionNm: '', employeeNo: '' },
          ])
        }
      >
        사원 적용 대체
      </button>
    </div>
  ),
}));
vi.mock('../src/shared/components/department-picker', () => ({
  DepartmentPickerDialog: ({ onChange }: Record<string, any>) => (
    <button type="button" onClick={() => onChange({ departmentId: 9, departmentNm: '생산팀', departmentPath: '생산팀' })}>
      부서 선택 대체
    </button>
  ),
}));

import { PermissionGroupTable } from '../src/pages/groupware/community/workspace/components/PermissionGroupTable';
import { PostComposerDialog } from '../src/pages/groupware/community/workspace/components/PostComposerDialog';
import { RoomSettingsDialog } from '../src/pages/groupware/community/workspace/components/RoomSettingsDialog';
import { createFixtureStore } from './fixtures/workspace';

const store = createFixtureStore();
const salesRoom = store.rooms[0];
const designRoom = store.rooms[1];

describe('PostComposerDialog', () => {
  const renderComposer = (room = salesRoom) => {
    const onClose = vi.fn();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PostComposerDialog open room={room} onClose={onClose} onSubmit={onSubmit} />);
    return { onClose, onSubmit };
  };

  it('keeps the submit button disabled until a title is entered', () => {
    renderComposer();
    expect((screen.getByRole('button', { name: '등록' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '새 요청' } });
    expect((screen.getByRole('button', { name: '등록' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('submits the rich text body as html with the first column selected by default', async () => {
    const { onSubmit } = renderComposer();
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '새 요청' } });
    fireEvent.change(screen.getByLabelText('글 내용'), { target: { value: '본문입니다' } });
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        title: '새 요청',
        body: '<p>본문입니다</p>',
        columnId: '11',
        files: [],
        removedAttachmentIds: [],
      }),
    );
  });

  it('submits an empty body as an empty string', async () => {
    const { onSubmit } = renderComposer();
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '제목만' } });
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0].body).toBe('');
  });

  it('lists picked files with the shared attachment list, lets the user remove one and sends the files', async () => {
    const { onSubmit } = renderComposer();
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '파일 첨부' } });
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const keep = new File(['hello'], 'keep.txt', { type: 'text/plain' });
    const drop = new File(['bye'], 'drop.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [keep, drop] } });
    const list = await screen.findByTestId('workspace-composer-attachments');
    expect(within(list).getByText('keep.txt')).toBeTruthy();
    fireEvent.click(within(list).getAllByRole('button', { name: '첨부 파일 삭제' })[1]);
    expect(within(list).queryByText('drop.txt')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    const [{ files, removedAttachmentIds }] = onSubmit.mock.calls[0];
    expect(files).toHaveLength(1);
    expect(files[0]).toBe(keep);
    expect(removedAttachmentIds).toEqual([]);
  });

  it('asks for confirmation before discarding typed content', async () => {
    const { onClose } = renderComposer();
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '작성 중' } });
    fireEvent.click(screen.getAllByRole('button', { name: '닫기' })[0]);
    fireEvent.click(await screen.findByRole('button', { name: '계속 작성' }));
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('button', { name: '계속 작성' })).toBeNull());
    // jsdom은 전환 종료 이벤트가 없어 작성창이 aria-hidden으로 남으므로 hidden 포함해 작성창의 닫기 버튼을 잡는다.
    fireEvent.click(screen.getAllByRole('button', { name: '닫기', hidden: true })[0]);
    fireEvent.click(await screen.findByRole('button', { name: '버리고 닫기' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('shows the server message when submitting fails', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('저장 권한이 없습니다.'));
    render(<PostComposerDialog open room={salesRoom} onClose={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '새 요청' } });
    fireEvent.click(screen.getByRole('button', { name: '등록' }));
    expect((await screen.findByRole('alert')).textContent).toContain('저장 권한이 없습니다.');
  });
});

describe('PermissionGroupTable', () => {
  it('adds a group with read level and removes a group', () => {
    const onChange = vi.fn();
    render(<PermissionGroupTable groups={salesRoom.groups} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '그룹 추가' }));
    const added = onChange.mock.calls[0][0] as typeof salesRoom.groups;
    expect(added).toHaveLength(salesRoom.groups.length + 1);
    expect(added[added.length - 1]).toMatchObject({ level: 'read', members: [] });
    fireEvent.click(screen.getAllByRole('button', { name: '그룹 삭제' })[2]);
    expect((onChange.mock.calls[1][0] as typeof salesRoom.groups).map((group) => group.id)).toEqual([
      '101',
      '102',
    ]);
  });

  it('changes the level of a group', () => {
    const onChange = vi.fn();
    render(<PermissionGroupTable groups={salesRoom.groups} onChange={onChange} />);
    fireEvent.change(screen.getAllByLabelText('권한 수준')[2], { target: { value: 'write' } });
    expect((onChange.mock.calls[0][0] as typeof salesRoom.groups)[2].level).toBe('write');
  });
});

describe('PermissionGroupTable members', () => {
  it('replaces only the user members from the employee picker and keeps department members', () => {
    const onChange = vi.fn();
    const groups = [
      {
        id: '501',
        name: '혼합',
        level: 'write' as const,
        members: [
          { kind: 'user' as const, userId: '3', name: '박지훈' },
          { kind: 'department' as const, departmentId: '8', name: '설계팀' },
        ],
      },
    ];
    render(<PermissionGroupTable groups={groups} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '사원 추가' }));
    expect(screen.getByText('초기 선택 3')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '사원 적용 대체' }));
    expect(onChange.mock.calls[0][0][0].members).toEqual([
      { kind: 'user', userId: '3', name: '박지훈' },
      { kind: 'user', userId: '77', name: '새사원' },
      { kind: 'department', departmentId: '8', name: '설계팀' },
    ]);
  });

  it('adds a department member once and removes a member with its chip', () => {
    const onChange = vi.fn();
    const groups = [{ id: '501', name: '부서', level: 'read' as const, members: [{ kind: 'department' as const, departmentId: '9', name: '생산팀' }] }];
    render(<PermissionGroupTable groups={groups} onChange={onChange} />);
    expect(screen.getByText('[부서] 생산팀')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '부서 추가' }));
    fireEvent.click(screen.getByRole('button', { name: '부서 선택 대체' }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('생산팀 제거'));
    expect(onChange.mock.calls[0][0][0].members).toEqual([]);
  });
});

describe('PostComposerDialog edit', () => {
  it('reports the existing attachments the user removed', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const post = store.posts.find((item) => item.id === '1004')!;
    render(<PostComposerDialog open room={designRoom} post={post} onClose={vi.fn()} onSubmit={onSubmit} />);
    const list = await screen.findByTestId('workspace-composer-attachments');
    fireEvent.click(within(list).getAllByRole('button', { name: '첨부 파일 삭제' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ files: [], removedAttachmentIds: ['5003'] });
  });
});

describe('RoomSettingsDialog', () => {
  const renderSettings = (onSave = vi.fn().mockResolvedValue(undefined), room = salesRoom) => {
    const onClose = vi.fn();
    render(
      <RoomSettingsDialog open room={room} defaultMember={null} onClose={onClose} onSave={onSave} />,
    );
    return { onSave, onClose };
  };

  it('방 색상을 견본에서 골라 저장한다', async () => {
    const { onSave } = renderSettings();
    fireEvent.click(screen.getByRole('button', { name: '방 색상' }));
    const swatch = screen.getAllByRole('button', { name: /^색상 #/ })[0];
    const color = swatch.getAttribute('aria-label')!.replace('색상 ', '');
    fireEvent.click(swatch);
    fireEvent.click(await screen.findByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].color).toBe(color);
  });

  it('방 이름을 똑같이 입력해야 삭제한다', async () => {
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(<RoomSettingsDialog open room={salesRoom} defaultMember={null} onClose={vi.fn()} onSave={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: '방 삭제' }));
    const confirm = screen.getByRole('button', { name: '삭제' }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('방 이름 확인'), { target: { value: salesRoom.name } });
    fireEvent.click(confirm);
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
  });

  it('삭제에 실패하면 확인 창에 사유를 보인다', async () => {
    const onDelete = vi.fn().mockRejectedValue(new Error('방 삭제 권한이 없습니다.'));
    render(<RoomSettingsDialog open room={salesRoom} defaultMember={null} onClose={vi.fn()} onSave={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: '방 삭제' }));
    fireEvent.change(screen.getByLabelText('방 이름 확인'), { target: { value: salesRoom.name } });
    fireEvent.click(screen.getByRole('button', { name: '삭제' }));
    expect((await screen.findByRole('alert')).textContent).toContain('방 삭제 권한이 없습니다.');
  });

  it('새 방에는 삭제 버튼이 없다', () => {
    render(<RoomSettingsDialog open room={null} defaultMember={null} onClose={vi.fn()} onSave={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByRole('button', { name: '방 삭제' })).toBeNull();
  });

  it('saves the edited room name', async () => {
    const { onSave } = renderSettings();
    fireEvent.change(screen.getByLabelText('방 이름'), { target: { value: '영업 2팀' } });
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toMatchObject({ id: '1', name: '영업 2팀' });
  });

  it('shows the service message in an alert when saving is rejected', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('방 설정 권한 그룹은 최소 1개 필요합니다.'));
    renderSettings(onSave);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    expect((await screen.findByRole('alert')).textContent).toContain('방 설정 권한 그룹은 최소 1개 필요합니다.');
  });

  it('lets the admin pick list or attachment view as the default view', async () => {
    const { onSave } = renderSettings();
    fireEvent.click(screen.getByRole('button', { name: '리스트' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].defaultView).toBe('list');
    expect(screen.getByRole('button', { name: '첨부' })).toBeTruthy();
  });

  it('lets the admin pick a color per column with the palette and clear it again', async () => {
    const colored = { ...salesRoom, columns: salesRoom.columns.map((column, index) => (index === 1 ? { ...column, color: '#22c55e' } : column)) };
    const { onSave } = renderSettings(undefined, colored);
    fireEvent.click(screen.getByRole('tab', { name: /^상태/ }));
    fireEvent.click(screen.getByRole('button', { name: '상태 1 색상' }));
    fireEvent.click(screen.getByRole('button', { name: '색상 #ef4444' }));
    fireEvent.click(screen.getByRole('button', { name: '상태 2 색상' }));
    fireEvent.click(screen.getByRole('button', { name: '기본 색상' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const columns = onSave.mock.calls[0][0].columns;
    expect(columns[0].color).toBe('#ef4444');
    expect(columns[1].color).toBeUndefined();
  });

  it('blocks saving without a room name', () => {
    renderSettings();
    fireEvent.change(screen.getByLabelText('방 이름'), { target: { value: '  ' } });
    expect((screen.getByRole('button', { name: '저장' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('adds a column and forces the feed view when all columns are removed', async () => {
    const { onSave } = renderSettings(undefined, designRoom);
    expect((screen.getByRole('button', { name: '칸반' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('tab', { name: /^상태/ }));
    fireEvent.click(screen.getByRole('button', { name: '상태 추가' }));
    fireEvent.click(screen.getByRole('tab', { name: '기본' }));
    expect((screen.getByRole('button', { name: '칸반' }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole('tab', { name: /^상태/ }));
    fireEvent.click(screen.getByRole('button', { name: '상태 1 삭제' }));
    fireEvent.click(screen.getByRole('tab', { name: '기본' }));
    expect((screen.getByRole('button', { name: '칸반' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].defaultView).toBe('feed');
  });

  it('creates a new room whose first admin group contains the current user', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <RoomSettingsDialog open room={null} defaultMember={{ kind: 'user', userId: '3', name: '박지훈' }} onClose={vi.fn()} onSave={onSave} />,
    );
    fireEvent.change(screen.getByLabelText('방 이름'), { target: { value: '새 협업방' } });
    fireEvent.click(screen.getByRole('button', { name: '만들기' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const saved = onSave.mock.calls[0][0];
    expect(saved.name).toBe('새 협업방');
    expect(saved.id).not.toMatch(/^d+$/);
    expect(saved.groups[0]).toMatchObject({ level: 'admin', members: [{ kind: 'user', userId: '3', name: '박지훈' }] });
  });
});
