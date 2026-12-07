import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WorkStandardFormulaOverview } from '../src/pages/co/work-standard/status/components/WorkStandardFormulaOverview';
import { WorkStandardProcessFlow } from '../src/pages/co/work-standard/status/components/WorkStandardProcessFlow';
import { createEmptyProcessRow } from '../src/pages/co/work-standard/data/workStandardProcess';
import { createFormulaRow } from '../src/pages/co/work-standard/data/workStandardFormula';

describe('work standard process flow', () => {
  it('shows the process steps in order with arrows and marks important steps', () => {
    const rows = [
      { ...createEmptyProcessRow(), rowId: 'a', processName: '해동', processGroup: '전처리' },
      { ...createEmptyProcessRow(), rowId: 'b', processName: '가열', processGroup: '조리', important: true, tempFrom: 80, tempTo: 90 },
    ];
    render(<WorkStandardProcessFlow rows={rows} />);
    const list = screen.getByRole('list', { name: '공정절차' });
    const steps = within(list).getAllByRole('listitem');
    expect(steps).toHaveLength(2);
    expect(steps[0]).toHaveTextContent('해동');
    expect(steps[1]).toHaveTextContent('가열');
    expect(steps[1]).toHaveTextContent('중요');
    expect(steps[1]).not.toHaveTextContent('80~90');
    expect(within(steps[0]!).getByTestId('process-flow-number')).toHaveTextContent('1');
    expect(screen.getAllByTestId('process-flow-arrow')).toHaveLength(1);
  });

  it('shows the process photo when it exists and the step number otherwise, in equally sized cards', () => {
    const rows = [
      { ...createEmptyProcessRow(), rowId: 'a', processName: '해동', processImage: 'data:image/png;base64,AAAA', inputMaterials: '가 > 나' },
      { ...createEmptyProcessRow(), rowId: 'b', processName: '아주아주아주긴공정이름입니다 열두글자 이상' },
    ];
    render(<WorkStandardProcessFlow rows={rows} />);
    expect(screen.getByRole('img', { name: '해동 공정 사진' })).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    const numbers = screen.getAllByTestId('process-flow-number');
    expect(numbers).toHaveLength(1);
    expect(numbers[0]).toHaveTextContent('2');
    expect(screen.getAllByTestId('process-flow-inputs')[0]).toHaveTextContent('투입 가 > 나');
    expect(screen.getAllByTestId('process-flow-inputs')[1]).toHaveTextContent('투입 -');
    const cards = screen.getAllByTestId('process-flow-card');
    expect(getComputedStyle(cards[0]!).height).toBe(getComputedStyle(cards[1]!).height);
    expect(getComputedStyle(cards[0]!).width).toBe(getComputedStyle(cards[1]!).width);
  });

  it('shows an empty message when there are no steps', () => {
    render(<WorkStandardProcessFlow rows={[]} />);
    expect(screen.getByText('등록된 공정절차가 없습니다.')).toBeInTheDocument();
  });
});

describe('work standard formula overview', () => {
  const row = (overrides: Record<string, unknown>) => ({ ...createFormulaRow(), ...overrides });

  it('lists the formula with BOM labels, the dissolving flag and the 합계', () => {
    render(
      <WorkStandardFormulaOverview
        rows={[
          row({ rowId: '1', inputOrder: '1', materialName: '카카오', contentPercent: 60, bomType: 'PURCHASE' }),
          row({ rowId: '2', inputOrder: '2', materialName: '반제품A', contentPercent: 40, bomType: 'SEMI', materialDissolving: true }),
        ] as never}
      />,
    );
    const table = screen.getByRole('table', { name: '배합비' });
    expect(within(table).getByText('구매품')).toBeInTheDocument();
    expect(within(table).getByText('반제품')).toBeInTheDocument();
    expect(within(table).getByLabelText('원료풀기 사용')).toBeInTheDocument();
    expect(within(table).getByRole('row', { name: /합계/ })).toHaveTextContent('100');
  });

  it('shows an empty message when there is no formula', () => {
    render(<WorkStandardFormulaOverview rows={[]} />);
    expect(screen.getByText('등록된 배합비가 없습니다.')).toBeInTheDocument();
  });
});
