import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import type { Editor } from '@tiptap/react';
import { CellSelection } from '@tiptap/pm/tables';
import { describe, expect, it, vi } from 'vitest';
import {
  RichTextEditor,
  RichTextEditorToolbar,
} from '../src/shared/components/rich-text-editor/RichTextEditor';

// jsdom에는 좌표 함수가 없어 ProseMirror의 커서 스크롤이 실패한다.
for (const prototype of [Text.prototype, Range.prototype]) {
  Object.assign(prototype, {
    getClientRects: () => [],
    getBoundingClientRect: () => new DOMRect(),
  });
}

const TABLE = '<table><tbody>'
  + '<tr><th style="background-color: red" colwidth="90"><p>a</p></th><th style="background-color: blue" colwidth="120"><p>b</p></th></tr>'
  + '<tr><td style="background-color: green" colwidth="90"><p>c</p></td><td style="text-align: right" colwidth="120"><p>d</p></td></tr>'
  + '</tbody></table>';

async function setup(content?: string) {
  let instance: Editor | null = null;
  function Harness() {
    const [editor, setEditor] = useState<Editor | null>(null);
    return (
      <>
        <RichTextEditor
          ariaLabel="본문"
          content={content}
          onEditorReady={(ready) => {
            instance = ready;
            setEditor(ready);
          }}
        />
        <RichTextEditorToolbar editor={editor} />
      </>
    );
  }
  render(<Harness />);
  const dom = await screen.findByRole('textbox', { name: '본문' });
  await waitFor(() => expect(screen.getByRole('button', { name: '툴바 열기' })).toBeEnabled());
  return { dom, editor: () => instance! };
}

const cell = (dom: HTMLElement, row: number, column: number) =>
  dom.querySelectorAll('tr')[row].children[column] as HTMLElement;

async function choose(dom: HTMLElement, row: number, column: number, name: string) {
  fireEvent.contextMenu(cell(dom, row, column));
  fireEvent.click(await screen.findByRole('menuitem', { name }));
  await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
}

const describeRow = (dom: HTMLElement, index: number) =>
  Array.from(dom.querySelectorAll('tr')[index].children).map(
    (item) => [item.tagName, item.getAttribute('style'), item.getAttribute('colwidth')],
  );

describe('본문 표 편집', () => {
  it('새 표는 넓은 칸으로 삽입하고 툴바에는 표 편집 버튼이 없다', async () => {
    const { dom } = await setup();
    fireEvent.click(screen.getByRole('button', { name: '툴바 열기' }));
    fireEvent.click(screen.getByRole('button', { name: '표 삽입' }));
    await waitFor(() => expect(dom.querySelectorAll('td')).toHaveLength(9));
    dom.querySelectorAll('td').forEach((item) => expect(item.getAttribute('colwidth')).toBe('160'));
    expect(screen.queryByRole('button', { name: '행 추가' })).toBeNull();
  });

  it('오른쪽 버튼 메뉴로 추가한 행·열은 누른 칸의 스타일·폭·제목 칸 여부를 따른다', async () => {
    const { dom } = await setup(TABLE);
    await choose(dom, 1, 0, '아래에 행 추가');
    expect(dom.querySelectorAll('tr')).toHaveLength(3);
    expect(describeRow(dom, 2)).toEqual(describeRow(dom, 1));

    await choose(dom, 1, 0, '오른쪽에 열 추가');
    expect(dom.querySelectorAll('tr')[0].children).toHaveLength(3);
    for (const index of [0, 1, 2]) {
      expect(describeRow(dom, index)[1]).toEqual(describeRow(dom, index)[0]);
    }

    await choose(dom, 1, 0, '행 삭제');
    expect(dom.querySelectorAll('tr')).toHaveLength(2);
    await choose(dom, 0, 0, '열 삭제');
    expect(dom.querySelectorAll('tr')[0].children).toHaveLength(2);
    await choose(dom, 0, 0, '표 삭제');
    expect(dom.querySelector('table')).toBeNull();
  });

  it('선택한 칸을 병합하고 다시 해제한다', async () => {
    const { dom, editor } = await setup(TABLE);
    fireEvent.contextMenu(cell(dom, 0, 0));
    expect(await screen.findByRole('menuitem', { name: '셀 병합' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());

    const positions: number[] = [];
    editor().state.doc.descendants((node, position) => {
      if (node.type.name === 'tableHeader') positions.push(position);
    });
    act(() => {
      const { state, view } = editor();
      view.dispatch(state.tr.setSelection(CellSelection.create(state.doc, positions[0], positions[1])));
    });
    await choose(dom, 0, 1, '셀 병합');
    expect(cell(dom, 0, 0)).toHaveAttribute('colspan', '2');

    await choose(dom, 0, 0, '병합 해제');
    expect(dom.querySelectorAll('tr')[0].children).toHaveLength(2);
  });

  it('메뉴를 누르는 동작은 바깥 영역에 전달하지 않는다(작성창이 커서를 옮기지 않게)', async () => {
    const outside = vi.fn();
    render(
      <div onMouseDown={(event) => outside((event.target as HTMLElement).getAttribute('role'))}>
        <RichTextEditor ariaLabel="본문" content={TABLE} />
      </div>,
    );
    const dom = await screen.findByRole('textbox', { name: '본문' });
    await waitFor(() => expect(dom.querySelector('td')).not.toBeNull());
    fireEvent.contextMenu(cell(dom, 0, 0));
    fireEvent.mouseDown(await screen.findByRole('menuitem', { name: '표 삭제' }));
    expect(outside).not.toHaveBeenCalled();
  });
});
