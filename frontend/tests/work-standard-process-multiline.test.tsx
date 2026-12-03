import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WorkStandardProcessTab } from '../src/pages/co/work-standard/components/WorkStandardProcessTab';
import { createEmptyProcessRow } from '../src/pages/co/work-standard/data/workStandardProcess';

describe('WorkStandardProcessTab multiline descriptions', () => {
  it('marks required process name and description cells and omits the source column', async () => {
    const row = {
      ...createEmptyProcessRow(),
      rowId: 'process-required',
      processGroup: '혼합작업장',
    };

    render(<WorkStandardProcessTab rows={[row]} validationAttempt={1} />);

    const grid = screen.getByRole('grid', { name: '공정절차 목록' });
    expect(screen.queryByRole('columnheader', { name: '출처' })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(grid.querySelector('[data-grid-error="공정명은(는) 필수입니다."]')).toBeInTheDocument();
      expect(grid.querySelector('[data-grid-error="작업설명은(는) 필수입니다."]')).toBeInTheDocument();
    });
  });

  it('renders each description line and expands the row to show both', () => {
    const description = '첫째 줄\n둘째 줄';
    const row = {
      ...createEmptyProcessRow(),
      rowId: 'process-multiline',
      processGroup: '혼합작업장',
      processName: '혼합',
      description,
    };

    render(<WorkStandardProcessTab rows={[row]} />);

    const descriptionCell = Array.from(
      screen.getByRole('grid', { name: '공정절차 목록' }).querySelectorAll('[role="gridcell"]'),
    ).find((cell) => cell.textContent?.includes(description));
    expect(descriptionCell).toBeDefined();
    expect(descriptionCell).toHaveStyle({ whiteSpace: 'pre-wrap' });
    expect(descriptionCell?.querySelector('span[title]')).toHaveStyle({ whiteSpace: 'pre-wrap' });

    const rowHeightHandle = screen.getByRole('button', {
      name: 'process-multiline 행 높이 조절',
    });
    expect(Number(rowHeightHandle.getAttribute('aria-valuenow'))).toBeGreaterThan(
      Number(rowHeightHandle.getAttribute('aria-valuemin')),
    );
  });

  it('sizes multiline rows by text line height', () => {
    const description = [
      '첫째 줄',
      '둘째 줄',
      '셋째 줄',
      '넷째 줄',
      '다섯째 줄',
      '여섯째 줄',
      '일곱째 줄',
    ].join('\n');
    const row = {
      ...createEmptyProcessRow(),
      rowId: 'process-compact-multiline',
      processGroup: '혼합작업장',
      processName: '혼합',
      description,
    };

    render(<WorkStandardProcessTab rows={[row]} />);

    const grid = screen.getByRole('grid', { name: '공정절차 목록' });
    const rowHeightHandle = screen.getByRole('button', {
      name: 'process-compact-multiline 행 높이 조절',
    });

    expect(Number(rowHeightHandle.getAttribute('aria-valuenow'))).toBeLessThan(
      Number(rowHeightHandle.getAttribute('aria-valuemin')) * 6,
    );
  });

  it('aligns multiline descriptions to the top of the row', () => {
    const row = {
      ...createEmptyProcessRow(),
      rowId: 'process-top-aligned',
      processGroup: '혼합작업장',
      processName: '혼합',
      description: '첫째 줄\n둘째 줄',
    };

    render(<WorkStandardProcessTab rows={[row]} />);

    const descriptionCell = Array.from(
      screen.getByRole('grid', { name: '공정절차 목록' }).querySelectorAll<HTMLElement>('[role="gridcell"]'),
    ).find((cell) => cell.textContent?.includes('첫째 줄'));

    expect(descriptionCell).toHaveStyle({ alignItems: 'flex-start' });
  });

  it('clips multiline text to the resized row instead of letting it overlap other rows', () => {
    const row = {
      ...createEmptyProcessRow(),
      rowId: 'process-resized-multiline',
      processGroup: '혼합작업장',
      processName: '혼합',
      description: '첫째 줄\n둘째 줄\n셋째 줄',
    };

    render(<WorkStandardProcessTab rows={[row]} />);

    const grid = screen.getByRole('grid', { name: '공정절차 목록' });
    const descriptionCell = Array.from(grid.querySelectorAll<HTMLElement>('[role="gridcell"]'))
      .find((cell) => cell.textContent?.includes('첫째 줄'));
    const rowHeightHandle = screen.getByRole('button', {
      name: 'process-resized-multiline 행 높이 조절',
    });
    expect(descriptionCell).toBeDefined();
    fireEvent.click(descriptionCell!);
    fireEvent.keyDown(rowHeightHandle, { key: 'ArrowUp' });

    expect(Number(rowHeightHandle.getAttribute('aria-valuenow'))).toBeLessThan(96);
    expect(descriptionCell).toHaveStyle({ overflow: 'hidden' });
  });

  it('keeps entered line breaks when a textarea edit is committed', () => {
    const row = {
      ...createEmptyProcessRow(),
      rowId: 'process-edited-multiline',
      processGroup: '혼합작업장',
      processName: '혼합',
      processMapId: 101,
      description: '',
    };

    render(<WorkStandardProcessTab rows={[row]} />);

    const grid = screen.getByRole('grid', { name: '공정절차 목록' });
    const descriptionCell = Array.from(
      grid.querySelectorAll<HTMLElement>('[role="gridcell"]'),
    ).find((cell) => cell.style.whiteSpace === 'pre-wrap');
    expect(descriptionCell).toBeDefined();
    fireEvent.doubleClick(descriptionCell!);
    const editor = screen.getByRole('textbox');
    fireEvent.change(editor, { target: { value: '첫째 줄\n둘째 줄' } });
    fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });

    const updatedDescriptionCell = Array.from(
      grid.querySelectorAll('[role="gridcell"]'),
    ).find((cell) => cell.textContent?.includes('첫째 줄\n둘째 줄'));
    expect(updatedDescriptionCell).toBeDefined();
    expect(updatedDescriptionCell).toHaveStyle({ whiteSpace: 'pre-wrap' });
  });
});
