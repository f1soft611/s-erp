import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import * as grid from '@f1soft/f1-grid';
import { AppSettingsProvider } from '../src/shared/context/AppSettingsContext';
import { useAppSettings } from '../src/shared/context/appSettings';

type ScaleProvider = ComponentType<{ scale: number; children: ReactNode }>;

const rows = [{ id: 1, name: 'row' }];
const columns: grid.F1GridColumn<(typeof rows)[number]>[] = [
  { field: 'name', headerName: 'Name' },
];

function Grid() {
  return <grid.F1Grid rowKey="id" rows={rows} columns={columns} rowHeight={40} />;
}

describe('F1Grid display scale injection', () => {
  it('uses the supplied scale and updates row dimensions', () => {
    const Provider = (grid as unknown as Record<string, unknown>)
      .F1GridDisplayScaleProvider as ScaleProvider;
    expect(Provider).toBeTypeOf('function');
    const view = render(<Provider scale={1}><Grid /></Provider>);
    expect(screen.getByRole('button', { name: '1 행 높이 조절' }))
      .toHaveAttribute('aria-valuenow', '40');
    view.rerender(<Provider scale={2}><Grid /></Provider>);
    expect(screen.getByRole('button', { name: '1 행 높이 조절' }))
      .toHaveAttribute('aria-valuenow', '80');
  });

  it('tracks ERP display scale changes', () => {
    function ChangeScale() {
      const { setDisplayScale } = useAppSettings();
      return <button onClick={() => setDisplayScale(1.5)}>Change scale</button>;
    }
    window.localStorage.removeItem('erp-display-scale');
    const view = render(<AppSettingsProvider><ChangeScale /><Grid /></AppSettingsProvider>);
    expect(screen.getByRole('button', { name: '1 행 높이 조절' }))
      .toHaveAttribute('aria-valuenow', '36');
    fireEvent.click(screen.getByText('Change scale'));
    expect(screen.getByRole('button', { name: '1 행 높이 조절' }))
      .toHaveAttribute('aria-valuenow', '60');
    view.unmount();
    window.localStorage.removeItem('erp-display-scale');
  });
});
