import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { F1Grid } from '../src/shared/components/f1-grid';

type Row = {
  id: string;
  description: string;
};

describe('F1Grid textarea editor', () => {
  it('keeps Enter as a newline and commits with Ctrl+Enter', () => {
    const onChangesChange = vi.fn();

    render(
      <F1Grid<Row>
        ariaLabel="Textarea test grid"
        storageKey="f1-grid-textarea-test"
        rows={[{ id: 'row-1', description: '기존 설명' }]}
        columns={[
          {
            field: 'description',
            headerName: '작업설명',
            type: 'textarea',
            editable: true,
          },
        ]}
        rowKey="id"
        createRow={() => ({ id: 'new-row', description: '' })}
        onChangesChange={onChangesChange}
        height={160}
      />,
    );

    fireEvent.doubleClick(screen.getByText('기존 설명'));
    const editor = screen.getByRole('textbox');
    expect(editor.tagName).toBe('TEXTAREA');

    fireEvent.change(editor, { target: { value: '첫 줄\n둘째 줄' } });
    fireEvent.keyDown(editor, { key: 'Enter' });
    expect(screen.getByRole('textbox')).toBeInTheDocument();

    fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onChangesChange).toHaveBeenCalled();
  });

  it('expands multiline rows only when the grid option is enabled', () => {
    const value = '첫째 줄\n둘째 줄';

    render(
      <F1Grid<Row>
        ariaLabel="Textarea display grid"
        storageKey="f1-grid-textarea-display-test"
        rows={[{ id: 'row-1', description: value }]}
        columns={[
          {
            field: 'description',
            headerName: '작업설명',
            type: 'textarea',
            editable: false,
            wrapText: true,
            multiLineRows: true,
            getCellStyle: () => ({ whiteSpace: 'pre-wrap' }),
          },
        ]}
        rowKey="id"
        createRow={() => ({ id: 'new-row', description: '' })}
        height={160}
      />,
    );

    const cell = screen.getByRole('gridcell');
    expect(cell.textContent).toContain(value);
    expect(cell).toHaveStyle({ whiteSpace: 'pre-wrap' });
    const rowHeightHandle = screen.getByRole('button', { name: 'row-1 행 높이 조절' });
    expect(Number(rowHeightHandle.getAttribute('aria-valuenow'))).toBeGreaterThan(
      Number(rowHeightHandle.getAttribute('aria-valuemin')),
    );
  });

  it('keeps multiline row expansion disabled by default', () => {
    render(
      <F1Grid<Row>
        ariaLabel="Textarea default row grid"
        storageKey="f1-grid-textarea-default-row-test"
        rows={[{ id: 'row-1', description: '첫째 줄\n둘째 줄' }]}
        columns={[
          {
            field: 'description',
            headerName: '작업설명',
            type: 'textarea',
            editable: false,
            wrapText: true,
            getCellStyle: () => ({ whiteSpace: 'pre-wrap' }),
          },
        ]}
        rowKey="id"
        createRow={() => ({ id: 'new-row', description: '' })}
        height={160}
      />,
    );

    const rowHeightHandle = screen.getByRole('button', { name: 'row-1 행 높이 조절' });
    expect(rowHeightHandle.getAttribute('aria-valuenow')).toBe(
      rowHeightHandle.getAttribute('aria-valuemin'),
    );
  });

  it('keeps manual row resizing available when multiline rows are enabled', () => {
    render(
      <F1Grid<Row>
        ariaLabel="Textarea manual resize grid"
        storageKey="f1-grid-textarea-manual-resize-test"
        rows={[{ id: 'row-1', description: '첫째 줄\n둘째 줄' }]}
        columns={[
          {
            field: 'description',
            headerName: '작업설명',
            type: 'textarea',
            editable: false,
            multiLineRows: true,
          },
        ]}
        rowKey="id"
        createRow={() => ({ id: 'new-row', description: '' })}
        height={160}
      />,
    );

    const rowHeightHandle = screen.getByRole('button', { name: 'row-1 행 높이 조절' });
    const initialHeight = Number(rowHeightHandle.getAttribute('aria-valuenow'));
    fireEvent.keyDown(rowHeightHandle, { key: 'ArrowDown' });

    expect(Number(rowHeightHandle.getAttribute('aria-valuenow'))).toBeGreaterThan(
      initialHeight,
    );
  });
});
