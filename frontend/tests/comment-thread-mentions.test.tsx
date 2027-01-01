import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Editor } from '@tiptap/core';
import { describe, expect, it, vi } from 'vitest';
import { TiptapCommentThread } from '../src/shared/components/feed/TiptapCommentThread';

const options = [
  { userId: 1, name: '홍길동', departmentName: '영업', profileImage: 'data:image/png;base64,AA==' },
  { userId: 2, name: '홍길동', departmentName: '전산' },
];

const editorOf = async (name: string) => {
  const box = await screen.findByRole('textbox', { name });
  return (box as HTMLElement & { editor: Editor }).editor;
};

const type = (editor: Editor, action: () => void) => act(() => { editor.commands.focus('end'); action(); });

describe('TiptapCommentThread mentions', () => {
  it('opens the list right after a line break and shows profile images', async () => {
    render(<TiptapCommentThread enableMentions mentionOptions={options} />);
    const editor = await editorOf('댓글 입력');

    type(editor, () => { editor.commands.insertContent('abc'); editor.commands.setHardBreak(); editor.commands.insertContent('@'); });

    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(document.querySelector('[role="option"] img')?.getAttribute('src')).toBe('data:image/png;base64,AA==');
  });

  it('sends the picked user among same names and keeps the saved html plain', async () => {
    const onSubmit = vi.fn();
    render(<TiptapCommentThread enableMentions mentionOptions={options} onSubmitComment={onSubmit} />);
    const editor = await editorOf('댓글 입력');

    type(editor, () => { editor.commands.insertContent('@홍'); });
    fireEvent.click(screen.getByRole('option', { name: /전산/ }));
    type(editor, () => { editor.commands.insertContent('님 확인'); });
    fireEvent.click(screen.getByRole('button', { name: '등록' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    const [content, , userIds, mentionAll] = onSubmit.mock.calls[0];
    expect(userIds).toEqual([2]);
    expect(mentionAll).toBe(false);
    expect(content).not.toContain('<span');
  });

  it('allows mentions while editing a comment', async () => {
    const onEdit = vi.fn();
    render(
      <TiptapCommentThread
        enableMentions
        showComposer={false}
        mentionOptions={[{ userId: 3, name: '이서연' }]}
        comments={[{ id: 7, author: '나', content: '<p>확인</p>', createdAt: '2027-01-01', isEditable: true }]}
        onEditComment={onEdit}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '댓글 메뉴 나' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '수정' }));
    const editor = await editorOf('댓글 수정 입력');

    type(editor, () => { editor.commands.insertContent(' @이'); });
    fireEvent.click(screen.getByRole('option', { name: /이서연/ }));
    fireEvent.click(screen.getByRole('button', { name: '수정' }));

    await waitFor(() => expect(onEdit).toHaveBeenCalled());
    expect(onEdit.mock.calls[0][3]).toEqual([3]);
  });
});
