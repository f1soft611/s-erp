import { render, screen } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import * as grid from '@f1soft/f1-grid';

type DecimalProvider = ComponentType<{
  rule?: { places: number; trailingZeros: 'FIXED'; rounding: 'HALF_UP' };
  children: ReactNode;
}>;

describe('F1Grid decimal policy injection', () => {
  it('uses the supplied rule and updates when it changes', () => {
    const Provider = (grid as unknown as Record<string, unknown>)
      .F1GridDecimalProvider as DecimalProvider;
    expect(Provider).toBeTypeOf('function');

    const renderGrid = (places: number) => (
      <Provider rule={{ places, trailingZeros: 'FIXED', rounding: 'HALF_UP' }}>
        <grid.F1Grid
          rowKey="id"
          rows={[{ id: 1, amount: 1.2 }]}
          columns={[{ field: 'amount', headerName: 'Amount', type: 'decimal' }]}
        />
      </Provider>
    );
    const view = render(renderGrid(2));
    expect(screen.getByText('1.20')).toBeInTheDocument();
    view.rerender(renderGrid(3));
    expect(screen.getByText('1.200')).toBeInTheDocument();
  });
});
