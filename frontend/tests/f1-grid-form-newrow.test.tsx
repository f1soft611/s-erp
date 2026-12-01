import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { F1GridColumn } from '../src/shared/components/f1-grid';
import { F1GridFormModal } from '../src/shared/components/f1-grid/form/F1GridFormModal';
import { buildGridFormSections } from '../src/shared/components/f1-grid/form/GridFormModel';

type Row = { id: number; a: string; b: string; c: string; d: string };

const columns: F1GridColumn<Row>[] = [
  { field: 'a', headerName: 'A', editable: true, form: { group: '그룹', order: 1 } },
  { field: 'b', headerName: 'B', editable: true, form: { group: '그룹', order: 2 } },
  { field: 'c', headerName: 'C', editable: true, form: { group: '그룹', order: 3, newRow: true } },
  { field: 'd', headerName: 'D', editable: true, form: { group: '그룹', order: 4 } },
];
const row: Row = { id: 1, a: '', b: '', c: '', d: '' };

describe('grid form newRow option', () => {
  it('flags only the fields that ask to start a new row', () => {
    const [section] = buildGridFormSections(columns, row);
    expect(section.fields.map((field) => [String(field.field), field.newRow === true])).toEqual([
      ['a', false], ['b', false], ['c', true], ['d', false],
    ]);
    expect(section.fields[0]).not.toHaveProperty('newRow');
  });

  it('marks the new-row field in the form and leaves the others unchanged', () => {
    render(
      <F1GridFormModal open mode="create" row={row} columns={columns} rowKey="id" plugin={{}}
        onCancel={vi.fn()} onApply={vi.fn()} />,
    );

    expect(screen.getByTestId('f1-grid-form-field-c')).toHaveAttribute('data-new-row', 'true');
    for (const field of ['a', 'b', 'd']) {
      expect(screen.getByTestId(`f1-grid-form-field-${field}`)).not.toHaveAttribute('data-new-row');
    }
  });
});
