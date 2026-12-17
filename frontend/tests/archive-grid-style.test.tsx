import { render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import { ArchiveFileGrid } from '../src/pages/groupware/community/archive/components/ArchiveFileGrid';
import type { ArchiveBrowserRow } from '../src/pages/groupware/community/archive/types/archive.types';

const rows: ArchiveBrowserRow[] = [
  { rowKey: 'section:files', parentId: null, rowType: 'section', name: '파일', label: '파일' },
  {
    rowKey: 'file:1',
    parentId: 'section:files',
    rowType: 'file',
    name: 'a.pdf',
    file: { boardFileId: 1, postId: 1, fileName: 'a.pdf', owned: true },
    active: true,
  },
];

describe('ArchiveFileGrid inside the explorer panel', () => {
  it('drops the grid outer border and paints the header row with the paper color', async () => {
    const theme = createTheme();
    render(
      <ThemeProvider theme={theme}>
        <ArchiveFileGrid
          rows={rows}
          loading={false}
          canUpdate
          canDelete
          canExportExcel={false}
          onFolderOpen={vi.fn()}
          onDownload={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      </ThemeProvider>,
    );
    const grid = await screen.findByRole('grid', { name: '자료실' });
    expect(parseFloat(getComputedStyle(grid).borderTopWidth)).toBe(0);
    expect(parseFloat(getComputedStyle(grid).borderTopLeftRadius)).toBe(0);
    const headerRow = grid.querySelector('[role="row"]') as HTMLElement;
    expect(getComputedStyle(headerRow).backgroundColor).toBe('rgb(255, 255, 255)');
  });
});
