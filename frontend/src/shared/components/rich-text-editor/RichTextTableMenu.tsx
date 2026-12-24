import { useEffect, useState } from 'react';
import { Divider, Menu, MenuItem } from '@mui/material';
import { TextSelection } from '@tiptap/pm/state';
import { CellSelection, selectedRect } from '@tiptap/pm/tables';
import type { Editor } from '@tiptap/react';

// 빈 칸은 최소 폭(16px)으로 그려지므로 새 표의 칸에는 기본 폭을 준다.
const NEW_TABLE_COLUMN_WIDTH = 160;

/** 커서가 있는 새 표의 칸을 기본 폭으로 채운다. */
export const fillColumnWidths = ({ tr }: { tr: Editor['state']['tr'] }) => {
  const { $from } = tr.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    const table = $from.node(depth);
    if (table.type.name !== 'table') continue;
    const start = $from.start(depth);
    table.descendants((node, position) => {
      if (node.type.name !== 'tableCell') return true;
      tr.setNodeMarkup(start + position, undefined, {
        ...node.attrs,
        colwidth: [NEW_TABLE_COLUMN_WIDTH],
      });
      return false;
    });
    break;
  }
  return true;
};

/**
 * 커서 칸의 행(아래) 또는 열(오른쪽)을 추가하고,
 * 새 칸이 기준 행·열의 종류(제목 칸)·스타일·폭을 그대로 따르게 한다.
 */
const addLineLikeCurrent = (editor: Editor, axis: 'row' | 'column') => {
  const { right, bottom } = selectedRect(editor.state);
  const chain = editor.chain().focus();
  if (axis === 'row') chain.addRowAfter();
  else chain.addColumnAfter();
  chain
    .command(({ tr }) => {
      const { map, table, tableStart } = selectedRect({ ...editor.state, selection: tr.selection, doc: tr.doc } as Editor['state']);
      const length = axis === 'row' ? map.width : map.height;
      for (let index = 0; index < length; index += 1) {
        const [row, column] = axis === 'row' ? [bottom, index] : [index, right];
        const position = map.map[row * map.width + column];
        const sourcePosition = map.map[axis === 'row' ? (row - 1) * map.width + column : row * map.width + column - 1];
        // 병합 칸이 새 줄까지 늘어난 자리는 그대로 둔다.
        if (position === sourcePosition) continue;
        const cell = table.nodeAt(position);
        const source = table.nodeAt(sourcePosition);
        if (!cell || !source) continue;
        const sourceWidths: number[] | null = source.attrs.colwidth;
        const widthIndex = axis === 'row' ? column - map.findCell(sourcePosition).left : (sourceWidths?.length ?? 1) - 1;
        const width = sourceWidths?.[widthIndex];
        tr.setNodeMarkup(tableStart + position, source.type, {
          ...cell.attrs,
          style: source.attrs.style,
          colwidth: width ? [width] : cell.attrs.colwidth,
        });
      }
      return true;
    })
    .run();
};

/** 누른 칸이 선택 영역 밖이면 그 칸으로 커서를 옮긴다(드래그로 고른 칸들은 유지). */
const selectCell = (editor: Editor, cell: Element) => {
  const { state, view } = editor;
  const { selection } = state;
  let selected = false;
  if (selection instanceof CellSelection) {
    selection.forEachCell((_node, position) => {
      if (view.nodeDOM(position) === cell) selected = true;
    });
  } else {
    selected = cell.contains(view.domAtPos(selection.from).node);
  }
  if (selected) return;
  const position = view.posAtDOM(cell, 0);
  view.dispatch(state.tr.setSelection(TextSelection.near(state.doc.resolve(position))));
};

/** 표 칸에서 마우스 오른쪽 버튼으로 여는 편집 메뉴. */
export function RichTextTableMenu({ editor, readOnly }: { editor: Editor | null; readOnly: boolean }) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!editor || readOnly) return;
    const dom = editor.view.dom;
    const findCell = (event: MouseEvent) => {
      const cell = (event.target as HTMLElement).closest?.('td, th');
      return cell && dom.contains(cell) ? cell : null;
    };
    // 오른쪽 버튼을 누르는 순간 브라우저가 칸 선택을 풀지 않게 한다.
    const handleMouseDown = (event: MouseEvent) => {
      if (event.button === 2 && findCell(event)) event.preventDefault();
    };
    const handleContextMenu = (event: MouseEvent) => {
      const cell = findCell(event);
      if (!cell) return;
      event.preventDefault();
      selectCell(editor, cell);
      setPosition({ top: event.clientY, left: event.clientX });
    };
    dom.addEventListener('mousedown', handleMouseDown);
    dom.addEventListener('contextmenu', handleContextMenu);
    return () => {
      dom.removeEventListener('mousedown', handleMouseDown);
      dom.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [editor, readOnly]);

  if (!editor || !position) return null;

  const item = (label: string, run: () => void, disabled = false) => (
    <MenuItem
      dense
      disabled={disabled}
      onClick={() => {
        setPosition(null);
        run();
      }}
    >
      {label}
    </MenuItem>
  );

  return (
    <Menu
      open
      onClose={() => setPosition(null)}
      anchorReference="anchorPosition"
      anchorPosition={position}
      disableRestoreFocus
      // 메뉴(포털)의 클릭이 작성창으로 전달되면 커서가 옮겨져 셀 선택이 풀린다.
      onMouseDown={(event) => event.stopPropagation()}
      transitionDuration={0}
    >
      {item('아래에 행 추가', () => addLineLikeCurrent(editor, 'row'))}
      {item('오른쪽에 열 추가', () => addLineLikeCurrent(editor, 'column'))}
      {item('행 삭제', () => editor.chain().focus().deleteRow().run())}
      {item('열 삭제', () => editor.chain().focus().deleteColumn().run())}
      <Divider />
      {item('셀 병합', () => editor.chain().focus().mergeCells().run(), !editor.can().mergeCells())}
      {item('병합 해제', () => editor.chain().focus().splitCell().run(), !editor.can().splitCell())}
      <Divider />
      {item('표 삭제', () => editor.chain().focus().deleteTable().run())}
    </Menu>
  );
}
