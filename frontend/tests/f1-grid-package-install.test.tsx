import { render, screen } from '@testing-library/react';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

it('does not require the legacy grid compatibility directory', () => {
  expect(existsSync(resolve(__dirname, '@f1soft/f1-grid'))).toBe(false);
});

it('resolves and renders F1Grid from the installed package', async () => {
  const packageName = '@f1soft/f1-grid';
  const { F1Grid } = await import(/* @vite-ignore */ packageName);
  render(
    <F1Grid
      rowKey="id"
      rows={[{ id: 1, name: 'Installed grid' }]}
      columns={[{ field: 'name', headerName: 'Name' }]}
    />,
  );
  expect(screen.getByText('Installed grid')).toBeInTheDocument();
});
