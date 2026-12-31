import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Profiler, type ComponentProps } from 'react';
import { createTheme } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAttachmentIconMeta } from '../src/shared/components/feed/attachmentIconMeta';
import { MemoryRouter } from 'react-router-dom';
import { DashboardContent } from '../src/pages/dashboard/components/DashboardContent';
import type { MenuPermission, ModuleItem } from '../src/pages/dashboard/types/dashboard';
import { readStoredViewMode } from '../src/shared/components/view-mode/viewModeStorage';
import { pageContentMap } from '../src/pages/dashboard/services/dashboardData';
import { ArchiveFileEditDialog } from '../src/pages/groupware/community/archive/components/ArchiveFileEditDialog';
import type { ArchiveFileRow } from '../src/pages/groupware/community/archive/types/archive.types';
import { preloadDashboardPages } from '../src/pages/dashboard/components/dashboardPages';

// 대시보드 업무 화면은 지연 로딩된다. 기존 동기 렌더링 단언을 유지하도록 화면 모듈을 미리 불러온다.
beforeAll(() => preloadDashboardPages(), 60_000);

const archiveServices = vi.hoisted(() => ({
  getSystemDate: vi.fn(),
  fetchArchiveFiles: vi.fn(),
  uploadArchiveFile: vi.fn(),
  updateArchiveFile: vi.fn(),
  deleteArchiveAttachment: vi.fn(),
  downloadArchiveAttachment: vi.fn(),
  fetchCommonCodeGroups: vi.fn(),
  fetchCommonCodeItems: vi.fn(),
  createCommonCodeItem: vi.fn(),
  updateCommonCodeItem: vi.fn(),
}));

vi.mock('../src/shared/services/systemDateService', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('../src/shared/services/systemDateService')
  >()),
  getSystemDate: archiveServices.getSystemDate,
}));

vi.mock(
  '../src/pages/groupware/community/archive/services/archiveBoardService',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../src/pages/groupware/community/archive/services/archiveBoardService')
    >()),
    fetchArchiveFiles: archiveServices.fetchArchiveFiles,
    uploadArchiveFile: archiveServices.uploadArchiveFile,
    updateArchiveFile: archiveServices.updateArchiveFile,
    deleteArchiveAttachment: archiveServices.deleteArchiveAttachment,
    downloadArchiveAttachment: archiveServices.downloadArchiveAttachment,
  }),
);

vi.mock(
  '../src/pages/co/master/common-code/services/commonCodeManagement.service',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../src/pages/co/master/common-code/services/commonCodeManagement.service')
    >()),
    fetchCommonCodeGroups: archiveServices.fetchCommonCodeGroups,
    fetchCommonCodeItems: archiveServices.fetchCommonCodeItems,
    createCommonCodeItem: archiveServices.createCommonCodeItem,
    updateCommonCodeItem: archiveServices.updateCommonCodeItem,
  }),
);

const moduleItem: ModuleItem = {
  id: 'groupware',
  name: '그룹웨어',
  icon: null,
  tree: [],
  menus: [],
};

const adminPermissions: MenuPermission = {
  read: true,
  create: true,
  update: true,
  delete: true,
  excel: true,
};

// 폴더 트리에도 같은 이름이 있으므로 목록(그리드) 안으로 범위를 좁힌다.
const archiveGrid = async () => within(await screen.findByRole('grid', { name: '자료실' }));

function renderArchive(
  permissions: MenuPermission = adminPermissions,
  isTenantAdmin = true,
) {
  return render(
    <DashboardContent
      selectedModule={moduleItem}
      currentMenuName="자료실"
      currentPageKey="archive"
      breadcrumbItems={['그룹웨어', '자료실']}
      content={
        pageContentMap.archive ?? {
          title: '자료실',
          description: '자료실 설명',
          cards: [],
          items: [],
        }
      }
      selectedMenuPermissions={permissions}
      isTenantAdmin={isTenantAdmin}
    />,
  );
}

describe('Archive file edit draft synchronization', () => {
  const file: ArchiveFileRow = {
    boardFileId: 1,
    postId: 11,
    fileName: 'alpha.pdf',
    categoryCode: 'A',
  };
  const categories = [
    { code: 'A', name: 'Folder A', active: true },
    { code: 'B', name: 'Folder B', active: true },
  ];
  type DraftSnapshot = { name: string; folderCode: string; error: string };
  const editor = (
    props: ComponentProps<typeof ArchiveFileEditDialog>,
    commits: DraftSnapshot[],
  ) => (
    <Profiler
      id="archive-draft"
      onRender={() => {
        const dialog = screen.queryByRole('dialog', { name: '파일 정보 수정' });
        if (!dialog) return;
        const fields = within(dialog);
        commits.push({
          name: fields.getByRole<HTMLInputElement>('textbox', { name: '파일명' }).value,
          folderCode: fields.getByRole('combobox', { name: '저장 폴더' })
            .parentElement?.querySelector('input')?.value ?? '',
          error: fields.queryByRole('alert')?.textContent ?? '',
        });
      }}
    >
      <ArchiveFileEditDialog {...props} />
    </Profiler>
  );
  const createProps = () => ({
    file,
    categories,
    saving: false,
    onClose: vi.fn(),
    onSave: vi.fn().mockResolvedValue(null),
  });

  it.each(['same-field clone', 'different file', 'null folder'] as const)(
    'resets the draft and error in the first commit for a %s, not for category or saving metadata',
    async (kind) => {
      const props = createProps();
      const commits: DraftSnapshot[] = [];
      const { rerender } = render(editor(props, commits));
      fireEvent.change(screen.getByRole('textbox', { name: '파일명' }), {
        target: { value: 'edited.pdf' },
      });
      fireEvent.click(screen.getByRole('button', { name: '저장', exact: true }));
      await screen.findByText('파일 정보를 저장하지 못했습니다. 다시 시도해 주세요.');

      rerender(editor({ ...props, categories: [...categories], saving: true }, commits));
      expect(screen.getByRole('textbox', { name: '파일명' })).toHaveValue('edited.pdf');
      expect(screen.getByRole('textbox', { name: '파일명' })).toBeDisabled();
      expect(screen.getByRole('alert')).toHaveTextContent('파일 정보를 저장하지 못했습니다.');
      rerender(editor(props, commits));
      expect(screen.getByRole('textbox', { name: '파일명' })).toHaveValue('edited.pdf');
      expect(screen.getByRole('alert')).toHaveTextContent('파일 정보를 저장하지 못했습니다.');

      const nextFile: ArchiveFileRow = kind === 'same-field clone'
        ? { ...file }
        : { boardFileId: 2, postId: 12, fileName: 'beta.pdf', categoryCode: kind === 'different file' ? 'B' : null };
      commits.length = 0;
      rerender(editor({ ...props, file: nextFile }, commits));

      expect(commits[0]).toEqual({
        name: kind === 'same-field clone' ? 'alpha.pdf' : 'beta.pdf',
        folderCode: kind === 'same-field clone' ? 'A' : kind === 'different file' ? 'B' : '',
        error: '',
      });
      expect(props.onSave).toHaveBeenCalledOnce();
      expect(props.onClose).not.toHaveBeenCalled();
    },
  );

  it('reopens after a null file with the current name and root folder without saving the abandoned draft', async () => {
    const props = createProps();
    const commits: DraftSnapshot[] = [];
    const { rerender } = render(editor(props, commits));
    fireEvent.change(screen.getByRole('textbox', { name: '파일명' }), {
      target: { value: 'abandoned.pdf' },
    });
    rerender(editor({ ...props, file: null }, commits));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: '파일 정보 수정' })).not.toBeInTheDocument();
    });
    commits.length = 0;
    rerender(editor({ ...props, file: { ...file, fileName: 'next.pdf', categoryCode: null } }, commits));

    expect(commits[0]).toEqual({ name: 'next.pdf', folderCode: '', error: '' });
    expect(props.onSave).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });
});

describe('Archive dashboard page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    archiveServices.getSystemDate.mockResolvedValue('2024-02-29');
    archiveServices.fetchArchiveFiles.mockImplementation(async (filters) => ({
      resultList:
        filters.folderCode === 'OLD'
          ? [
              {
                boardFileId: 55,
                postId: 14,
                fileName: '이전 자료.pdf',
                writerName: '홍길동',
                owned: true,
                uploadedAt: '2026-10-15T09:00:00',
                fileSize: 1024,
                categoryCode: 'OLD',
              },
            ]
          : filters.folderCode === 'MANUAL'
            ? []
            : [
                {
                  boardFileId: 31,
                  postId: 12,
                  fileName: '업무 가이드.pdf',
                  writerName: '홍길동',
                  owned: true,
                  uploadedAt: '2026-10-15T09:00:00',
                  fileSize: 1024,
                  categoryCode: 'GUIDE',
                },
              ],
      resultCnt: filters.folderCode === 'MANUAL' ? 0 : 1,
    }));
    archiveServices.uploadArchiveFile.mockResolvedValue({
      boardFileId: 44,
      postId: 40,
      fileName: 'new-file.pdf',
      writerName: '홍길동',
    });
    archiveServices.updateArchiveFile.mockResolvedValue({
      boardFileId: 31,
      postId: 12,
      fileName: '새 이름.pdf',
      categoryCode: 'MANUAL',
    });
    archiveServices.deleteArchiveAttachment.mockResolvedValue(undefined);
    archiveServices.downloadArchiveAttachment.mockResolvedValue(undefined);
    archiveServices.fetchCommonCodeGroups.mockResolvedValue([
      { id: 8, groupCode: 'WF_ARCHIVE_CATEGORY', useAt: 'Y' },
    ]);
    archiveServices.fetchCommonCodeItems.mockResolvedValue([
      { id: '21', groupId: '8', itemCode: 'GUIDE', itemNm: '업무양식', useAt: 'Y' },
      { id: '22', groupId: '8', itemCode: 'MANUAL', itemNm: '매뉴얼', useAt: 'Y' },
      { id: '23', groupId: '8', itemCode: 'OLD', itemNm: '이전 폴더', useAt: 'N' },
    ]);
    archiveServices.createCommonCodeItem.mockResolvedValue(undefined);
    archiveServices.updateCommonCodeItem.mockResolvedValue(undefined);
  });

  it('renders the folder and file sections with folder navigation', async () => {
    renderArchive();
    expect(await screen.findByRole('grid', { name: '자료실' })).toBeInTheDocument();
    expect(await screen.findByText('업무 가이드.pdf')).toBeInTheDocument();
    expect(screen.getByText('폴더')).toBeInTheDocument();
    expect(screen.getByText('파일')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '폴더 접기' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '파일 접기' })).toBeInTheDocument();
    expect(await (await archiveGrid()).findByText('업무양식')).toBeInTheDocument();
    expect((await archiveGrid()).getByText('매뉴얼')).toBeInTheDocument();
    const textPrimary = createTheme().palette.text.primary;
    const folderButton = (await archiveGrid()).getByRole('button', { name: '업무양식' });
    const fileButton = screen.getByRole('button', { name: '업무 가이드.pdf' });
    const folderIcon = folderButton.parentElement?.querySelector('svg');
    expect(folderButton).toHaveStyle({
      color: textPrimary,
      fontWeight: '700',
    });
    expect(folderIcon).toHaveStyle({
      color: createTheme().palette.text.secondary,
    });
    expect(fileButton).toHaveStyle({
      color: textPrimary,
      fontWeight: '400',
    });
    const attachmentIcon = getAttachmentIconMeta('업무 가이드.pdf');
    expect(screen.getByLabelText(`${attachmentIcon.label} 파일 아이콘`).parentElement)
      .toHaveStyle({
        color: attachmentIcon.color,
        backgroundColor: attachmentIcon.bg,
      });
    fireEvent.click((await archiveGrid()).getByRole('button', { name: '업무양식' }));

    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({ folderCode: 'GUIDE' }),
        expect.any(AbortSignal),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: '자료실' }));
    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({ folderCode: '' }),
        expect.any(AbortSignal),
      ),
    );
  }, 15000);

  it('downloads a file when its name is clicked', async () => {
    renderArchive();
    fireEvent.click(await screen.findByRole('button', { name: '업무 가이드.pdf' }));

    await waitFor(() =>
      expect(archiveServices.downloadArchiveAttachment).toHaveBeenCalledWith(
        expect.objectContaining({
          boardFileId: 31,
          postId: 12,
          fileName: '업무 가이드.pdf',
        }),
      ),
    );
  });

  it('uses a flex column to pass remaining height to the file tree', async () => {
    renderArchive();
    await screen.findByRole('grid', { name: '자료실' });

    const gridContainer = screen.getByTestId('archive-grid-container');

    expect(getComputedStyle(gridContainer).display).toBe('flex');
    expect(getComputedStyle(gridContainer).flexDirection).toBe('column');
  });

  it('gives the empty-list notice the same outer spacing as other page messages', async () => {
    archiveServices.fetchArchiveFiles.mockResolvedValue({ resultList: [], resultCnt: 0 });
    renderArchive();
    const notice = await screen.findByText('조건에 맞는 파일이 없습니다.');

    const messageArea = screen.getByTestId('archive-message-area');
    expect(messageArea).toContainElement(notice);
    expect(getComputedStyle(messageArea).paddingTop).toBe('16px');
    expect(getComputedStyle(messageArea).paddingLeft).toBe('16px');
    expect(getComputedStyle(messageArea).paddingRight).toBe('16px');
    // 아래 간격은 탐색기의 pt 16px만 담당한다(겹치면 32px).
    expect(getComputedStyle(messageArea).paddingBottom).not.toBe('16px');
    expect(getComputedStyle(screen.getByTestId('archive-grid-container')).paddingTop).toBe('16px');
  });

  it('shows only the highest-priority page message at a time', async () => {
    archiveServices.fetchArchiveFiles.mockResolvedValue({ resultList: [], resultCnt: 0 });
    renderArchive({ ...adminPermissions, read: false });

    const messageArea = await screen.findByTestId('archive-message-area');
    await waitFor(() =>
      expect(screen.queryByTestId('f1-grid-loading-overlay')).not.toBeInTheDocument(),
    );
    expect(messageArea).toHaveTextContent('조회 권한이 없어 자료실을 볼 수 없습니다.');
    expect(screen.queryByText('조건에 맞는 파일이 없습니다.')).not.toBeInTheDocument();
    expect(within(messageArea).getAllByRole('alert')).toHaveLength(1);
  });

  it('shows Excel export without root-add in the archive tree context menu', async () => {
    renderArchive();
    await screen.findByText('업무 가이드.pdf');
    const grid = await screen.findByRole('grid', { name: '자료실' });

    fireEvent.contextMenu(grid);

    expect(
      screen.queryByRole('menuitem', { name: '루트 추가' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: '엑셀 내보내기' }),
    ).toBeVisible();
  });

  it('hides Excel export when the archive menu does not grant Excel permission', async () => {
    renderArchive({ ...adminPermissions, excel: false });
    await screen.findByText('업무 가이드.pdf');
    const grid = await screen.findByRole('grid', { name: '자료실' });

    fireEvent.contextMenu(grid);

    expect(
      screen.queryByRole('menuitem', { name: '엑셀 내보내기' }),
    ).not.toBeInTheDocument();
  });

  it('sends keyword search to file-list API', async () => {
    renderArchive();
    const search = await screen.findByRole('textbox', { name: '자료 검색' });
    fireEvent.change(search, { target: { value: '홍길동' } });
    fireEvent.keyDown(search, { key: 'Enter' });

    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: '홍길동' }),
        expect.any(AbortSignal),
      ),
    );
  });

  it('initializes detailed date controls and summary to the recent year', async () => {
    renderArchive();
    expect(
      await screen.findByLabelText('적용된 날짜: 최근 1년'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenCalledWith(
        expect.objectContaining({
          uploadedFrom: '2023-02-28',
          uploadedTo: '2024-02-29',
          fileType: 'ALL',
        }),
        expect.any(AbortSignal),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));

    expect(screen.getByLabelText('올린 날짜 시작일')).toHaveValue('2023-02-28');
    expect(screen.getByLabelText('올린 날짜 종료일')).toHaveValue('2024-02-29');
  });

  it('restores the executed query and detailed criteria after server defaults load', async () => {
    window.sessionStorage.setItem(
      's-erp:page:community-archive',
      JSON.stringify({
        version: 1,
        value: {
          keyword: 'guide',
          folderCode: 'GUIDE',
          detailValues: {
            uploadedAt: { from: '2026-01-01', to: '2026-06-30' },
            fileType: 'PDF',
          },
        },
      }),
    );

    renderArchive();

    expect(await screen.findByRole('textbox', { name: '자료 검색' })).toHaveValue('guide');
    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenCalledWith(
        {
          keyword: 'guide',
          folderCode: 'GUIDE',
          uploadedFrom: '2026-01-01',
          uploadedTo: '2026-06-30',
          fileType: 'PDF',
        },
        expect.any(AbortSignal),
      ),
    );
    const toggle = screen.getByRole('button', { name: '상세 검색 열기' });
    expect(toggle).toHaveAttribute('aria-description', '적용된 상세 검색 조건 2개');
    fireEvent.click(toggle);
    expect(screen.getByLabelText('올린 날짜 시작일')).toHaveValue('2026-01-01');
    expect(screen.getByRole('combobox', { name: '유형' })).toHaveTextContent('PDF');
  });

  it('does not request archive files until the server date is resolved', async () => {
    let resolveSystemDate!: (date: string) => void;
    archiveServices.getSystemDate.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveSystemDate = resolve;
        }),
    );

    renderArchive();
    await waitFor(() =>
      expect(archiveServices.getSystemDate).toHaveBeenCalledOnce(),
    );
    expect(archiveServices.fetchArchiveFiles).not.toHaveBeenCalled();
    expect(screen.getByRole('grid', { name: '자료실' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('f1-grid-loading-overlay')).toBeInTheDocument();
    expect(screen.getByLabelText('적용된 날짜: —')).toBeInTheDocument();
    expect(screen.queryByText('분류 정보를 불러오는 중입니다.')).not.toBeInTheDocument();
    expect(screen.queryByText('조건에 맞는 파일이 없습니다.')).not.toBeInTheDocument();

    resolveSystemDate('2024-02-29');

    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenCalledWith(
        expect.objectContaining({
          uploadedFrom: '2023-02-28',
          uploadedTo: '2024-02-29',
        }),
        expect.any(AbortSignal),
      ),
    );
  });

  it('keeps only the grid spinner visible until categories finish loading', async () => {
    let resolveCategories!: (items: []) => void;
    archiveServices.fetchCommonCodeItems.mockImplementation(
      () => new Promise<[]>((resolve) => { resolveCategories = resolve; }),
    );
    archiveServices.fetchArchiveFiles.mockResolvedValue({ resultList: [], resultCnt: 0 });

    renderArchive();
    await waitFor(() => {
      expect(archiveServices.fetchCommonCodeItems).toHaveBeenCalled();
      expect(archiveServices.fetchArchiveFiles).toHaveBeenCalled();
      expect(screen.getByLabelText('적용된 날짜: 최근 1년')).toBeInTheDocument();
    });
    expect(screen.getByRole('grid', { name: '자료실' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('f1-grid-loading-overlay')).toBeInTheDocument();
    expect(screen.queryByText('분류 정보를 불러오는 중입니다.')).not.toBeInTheDocument();
    expect(screen.queryByText('조건에 맞는 파일이 없습니다.')).not.toBeInTheDocument();

    resolveCategories([]);

    expect(await screen.findByText('조건에 맞는 파일이 없습니다.')).toBeInTheDocument();
    expect(screen.queryByTestId('f1-grid-loading-overlay')).not.toBeInTheDocument();
    expect(screen.getByRole('grid', { name: '자료실' })).not.toHaveAttribute('aria-busy');
  });

  it('keeps only the grid spinner visible until files finish loading', async () => {
    let resolveFiles!: (result: { resultList: []; resultCnt: number }) => void;
    archiveServices.fetchArchiveFiles.mockImplementation(
      () => new Promise<{ resultList: []; resultCnt: number }>((resolve) => { resolveFiles = resolve; }),
    );

    renderArchive();
    await screen.findByText('업무양식');
    await waitFor(() => expect(archiveServices.fetchArchiveFiles).toHaveBeenCalled());
    expect(screen.getByRole('grid', { name: '자료실' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByTestId('f1-grid-loading-overlay')).toBeInTheDocument();
    expect(screen.queryByText('분류 정보를 불러오는 중입니다.')).not.toBeInTheDocument();
    expect(screen.queryByText('조건에 맞는 파일이 없습니다.')).not.toBeInTheDocument();

    resolveFiles({ resultList: [], resultCnt: 0 });

    expect(await screen.findByText('조건에 맞는 파일이 없습니다.')).toBeInTheDocument();
    expect(screen.queryByTestId('f1-grid-loading-overlay')).not.toBeInTheDocument();
  });

  it('shows a retry action when server date loading fails and starts after retry', async () => {
    archiveServices.getSystemDate
      .mockRejectedValueOnce(new Error('System date unavailable'))
      .mockResolvedValueOnce('2024-02-29');

    renderArchive();

    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.');
    expect(screen.queryByTestId('archive-grid-container')).not.toBeInTheDocument();
    expect(archiveServices.fetchArchiveFiles).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByTestId('f1-grid-loading-overlay')).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('button', { name: '검색 기본값 다시 불러오기' }));

    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenCalledWith(
        expect.objectContaining({
          uploadedFrom: '2023-02-28',
          uploadedTo: '2024-02-29',
        }),
        expect.any(AbortSignal),
      ),
    );
    expect(archiveServices.getSystemDate).toHaveBeenCalledTimes(2);
  });

  it('reapplies the recent-year defaults on detailed-search reset', async () => {
    renderArchive();

    fireEvent.click(await (await archiveGrid()).findByRole('button', { name: '업무양식' }));
    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({ folderCode: 'GUIDE' }),
        expect.any(AbortSignal),
      ),
    );

    const quickSearch = screen.getByRole('textbox', { name: '자료 검색' });
    fireEvent.change(quickSearch, { target: { value: '홍길동' } });
    fireEvent.keyDown(quickSearch, { key: 'Enter' });
    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({
          keyword: '홍길동',
          folderCode: 'GUIDE',
        }),
        expect.any(AbortSignal),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: '상세 검색 열기' }));
    fireEvent.change(screen.getByLabelText('올린 날짜 시작일'), {
      target: { value: '2024-01-01' },
    });
    fireEvent.change(screen.getByLabelText('올린 날짜 종료일'), {
      target: { value: '2024-01-31' },
    });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '유형' }));
    fireEvent.click(await screen.findByRole('option', { name: 'PDF' }));
    fireEvent.click(screen.getByRole('button', { name: '초기화' }));

    expect(quickSearch).toHaveValue('');
    expect(screen.getByLabelText('올린 날짜 시작일')).toHaveValue('2023-02-28');
    expect(screen.getByLabelText('올린 날짜 종료일')).toHaveValue('2024-02-29');
    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({
          keyword: '',
          folderCode: 'GUIDE',
          uploadedFrom: '2023-02-28',
          uploadedTo: '2024-02-29',
          fileType: 'ALL',
        }),
        expect.any(AbortSignal),
      ),
    );
  });

  it('submits date and file type filters from detailed search', async () => {
    renderArchive();
    fireEvent.click(
      await screen.findByRole('button', { name: '상세 검색 열기' }),
    );
    fireEvent.change(screen.getByLabelText('올린 날짜 시작일'), {
      target: { value: '2026-01-01' },
    });
    fireEvent.change(screen.getByLabelText('올린 날짜 종료일'), {
      target: { value: '2026-10-20' },
    });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '유형' }));
    fireEvent.click(await screen.findByRole('option', { name: 'PDF' }));
    fireEvent.click(screen.getByRole('button', { name: '조회' }));

    await waitFor(() =>
      expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
        expect.objectContaining({
          uploadedFrom: '2026-01-01',
          uploadedTo: '2026-10-20',
          fileType: 'PDF',
        }),
        expect.any(AbortSignal),
      ),
    );
  }, 15000);

  it('opens common-code management for folder creation only when permitted', async () => {
    const first = renderArchive();
    expect(await screen.findByText('업무 가이드.pdf')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: '새 폴더' }));

    expect(
      await screen.findByRole('grid', { name: '자료실 폴더 목록' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText('분류 정보를 불러오는 중입니다.')).toBeNull(),
    );
    first.unmount();
  });

  it('hides create actions when create permission is absent', async () => {
    renderArchive(
      { read: true, create: false, update: false, delete: false },
      true,
    );
    expect(await screen.findByText('업무 가이드.pdf')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText('분류 정보를 불러오는 중입니다.')).toBeNull(),
    );
    expect(screen.queryByRole('button', { name: '파일 업로드' })).toBeNull();
    expect(screen.queryByRole('button', { name: '새 폴더' })).toBeNull();
  });

  it('shows edit and delete actions only for the corresponding permissions', async () => {
    renderArchive({ read: true, create: true, update: false, delete: false });
    expect(await screen.findByText('업무 가이드.pdf')).toBeInTheDocument();
    expect(await screen.findByRole('grid', { name: '자료실' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '파일 정보 수정' })).toBeNull();
    expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
  });

  it('lets a non-admin user write by menu permission and control only owned files', async () => {
    renderArchive(adminPermissions, false);
    expect(await screen.findByText('업무 가이드.pdf')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '파일 업로드' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '파일 정보 수정' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '삭제' })).toBeInTheDocument();
  });

  it('hides edit and delete for files uploaded by someone else even with write permission', async () => {
    archiveServices.fetchArchiveFiles.mockImplementation(async () => ({
      resultList: [
        {
          boardFileId: 31,
          postId: 12,
          fileName: '업무 가이드.pdf',
          writerName: '다른 사람',
          owned: false,
          uploadedAt: '2026-10-15T09:00:00',
          fileSize: 1024,
          categoryCode: 'GUIDE',
        },
      ],
      resultCnt: 1,
    }));
    renderArchive(adminPermissions, false);
    expect(await screen.findByText('업무 가이드.pdf')).toBeInTheDocument();
    expect(await screen.findByRole('grid', { name: '자료실' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '파일 정보 수정' })).toBeNull();
    expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
    expect(screen.getByRole('button', { name: '다운로드' })).toBeInTheDocument();
  });

  it('shows the explorer folder tree with the current folder marked', async () => {
    renderArchive();
    await screen.findByText('업무 가이드.pdf');
    const tree = await screen.findByRole('navigation', { name: '폴더 트리' });
    expect(within(tree).getByText('전체 자료')).toBeInTheDocument();
    expect(within(tree).getByText('업무양식')).toBeInTheDocument();
    expect(within(tree).getByText('매뉴얼')).toBeInTheDocument();
    expect(within(tree).getByText('이전 폴더')).toBeInTheDocument();
    expect(within(tree).getByText('사용 중지')).toBeInTheDocument();
    expect(within(tree).getByRole('button', { name: '전체 자료' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: '상위 폴더' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '뒤로' })).toBeDisabled();
    expect(await screen.findByText('1개 파일')).toBeInTheDocument();
  });

  it('moves between folders from the tree with back, forward and up buttons', async () => {
    renderArchive();
    await screen.findByText('업무 가이드.pdf');
    const tree = await screen.findByRole('navigation', { name: '폴더 트리' });
    const lastFolder = () =>
      archiveServices.fetchArchiveFiles.mock.calls[archiveServices.fetchArchiveFiles.mock.calls.length - 1][0]
        .folderCode;

    fireEvent.click(within(tree).getByRole('button', { name: /매뉴얼/ }));
    await waitFor(() => expect(lastFolder()).toBe('MANUAL'));
    expect(within(tree).getByRole('button', { name: /매뉴얼/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: '상위 폴더' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '뒤로' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '앞으로' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    await waitFor(() => expect(lastFolder()).toBe(''));
    expect(screen.getByRole('button', { name: '앞으로' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: '앞으로' }));
    await waitFor(() => expect(lastFolder()).toBe('MANUAL'));

    fireEvent.click(screen.getByRole('button', { name: '상위 폴더' }));
    await waitFor(() => expect(lastFolder()).toBe(''));
    expect(screen.getByRole('button', { name: '상위 폴더' })).toBeDisabled();
  });

  describe('icon view', () => {
    const switchToIcons = async () => {
      expect(await screen.findByRole('grid', { name: '자료실' })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '아이콘 보기' }));
      return screen.findByRole('list', { name: '자료실 아이콘 보기' });
    };

    it('defaults to the detail grid and swaps it for tiles on toggle', async () => {
      renderArchive();
      await screen.findByText('업무 가이드.pdf');
      expect(screen.getByRole('button', { name: '자세히 보기' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.queryByRole('list', { name: '자료실 아이콘 보기' })).toBeNull();

      const list = await switchToIcons();
      expect(screen.queryByRole('grid', { name: '자료실' })).toBeNull();
      expect(screen.getByRole('button', { name: '아이콘 보기' })).toHaveAttribute('aria-pressed', 'true');
      expect(within(list).getByRole('button', { name: '업무양식' })).toBeInTheDocument();
      expect(within(list).getByRole('button', { name: '매뉴얼' })).toBeInTheDocument();
      expect(within(list).getByRole('button', { name: '업무 가이드.pdf' })).toBeInTheDocument();
      expect(within(list).getAllByRole('listitem').length).toBeGreaterThanOrEqual(4);
    });

    it('opens a folder tile and downloads from a file tile', async () => {
      renderArchive();
      const list = await switchToIcons();
      fireEvent.click(within(list).getByRole('button', { name: '업무 가이드.pdf' }));
      await waitFor(() =>
        expect(archiveServices.downloadArchiveAttachment).toHaveBeenCalledWith(
          expect.objectContaining({ boardFileId: 31, postId: 12 }),
        ),
      );
      fireEvent.click(within(list).getByRole('button', { name: '매뉴얼' }));
      await waitFor(() =>
        expect(archiveServices.fetchArchiveFiles).toHaveBeenLastCalledWith(
          expect.objectContaining({ folderCode: 'MANUAL' }),
          expect.any(AbortSignal),
        ),
      );
    });

    it('shows edit and delete only on tiles of files the user owns', async () => {
      renderArchive();
      const owned = await switchToIcons();
      expect(within(owned).getByRole('button', { name: '파일 정보 수정' })).toBeInTheDocument();
      expect(within(owned).getByRole('button', { name: '삭제' })).toBeInTheDocument();
      expect(within(owned).getByRole('button', { name: '다운로드' })).toBeInTheDocument();
    });

    it('hides edit and delete on tiles of other people files', async () => {
      archiveServices.fetchArchiveFiles.mockImplementation(async () => ({
        resultList: [
          { boardFileId: 31, postId: 12, fileName: '업무 가이드.pdf', writerName: '다른 사람', owned: false,
            uploadedAt: '2026-10-15T09:00:00', fileSize: 1024, categoryCode: 'GUIDE' },
        ],
        resultCnt: 1,
      }));
      renderArchive();
      const list = await switchToIcons();
      expect(within(list).getByRole('button', { name: '다운로드' })).toBeInTheDocument();
      expect(within(list).queryByRole('button', { name: '파일 정보 수정' })).toBeNull();
      expect(within(list).queryByRole('button', { name: '삭제' })).toBeNull();
    });

    it('remembers the chosen view for the next visit', async () => {
      const first = renderArchive();
      await switchToIcons();
      expect(readStoredViewMode('groupware-archive')).toBe('file');
      first.unmount();

      renderArchive();
      expect(await screen.findByRole('list', { name: '자료실 아이콘 보기' })).toBeInTheDocument();
      expect(screen.queryByRole('grid', { name: '자료실' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: '자세히 보기' }));
      expect(await screen.findByRole('grid', { name: '자료실' })).toBeInTheDocument();
      expect(readStoredViewMode('groupware-archive')).toBe('list');
    });
  });

  it('opens the edit dialog and updates the file name and folder', async () => {
    let finish!: () => void;
    archiveServices.updateArchiveFile.mockImplementationOnce(() => new Promise((resolve) => {
      finish = () => resolve({
        boardFileId: 31, postId: 12, fileName: '새 이름.pdf', categoryCode: 'MANUAL',
      });
    }));
    renderArchive();
    await screen.findByText('업무 가이드.pdf');
    fireEvent.click(await screen.findByRole('button', { name: '파일 정보 수정' }));
    fireEvent.change(screen.getByRole('textbox', { name: '파일명' }), {
      target: { value: '새 이름.pdf' },
    });
    fireEvent.mouseDown(screen.getByRole('combobox', { name: '저장 폴더' }));
    fireEvent.click(await screen.findByRole('option', { name: '매뉴얼' }));
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() =>
      expect(archiveServices.updateArchiveFile).toHaveBeenCalledWith(
        31,
        { postId: 12, fileName: '새 이름.pdf', folderCode: 'MANUAL' },
      ),
    );
    expect(screen.getByRole('progressbar', { name: '저장 중' }))
      .toHaveStyle({ width: '16px', height: '16px' });
    const saveButton = screen.getByRole('button', { name: '저장', exact: true });
    expect(saveButton).toBeDisabled();
    fireEvent.click(saveButton);
    expect(archiveServices.updateArchiveFile).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '파일 정보 수정' })).not.toBeInTheDocument());
    expect(screen.queryByRole('progressbar', { name: '저장 중' })).not.toBeInTheDocument();
  }, 15000);

  it('keeps files in inactive folders downloadable and read-only', async () => {
    renderArchive();
    fireEvent.click(await (await archiveGrid()).findByRole('button', { name: '이전 폴더' }));

    expect(await screen.findByText('이전 자료.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다운로드' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '파일 정보 수정' })).toBeNull();
    expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
  });

  it('confirms a file deletion before sending the request', async () => {
    renderArchive();
    await screen.findByText('업무 가이드.pdf');
    fireEvent.click(await screen.findByRole('button', { name: '삭제' }));
    expect(
      await screen.findByRole('dialog', { name: '자료 삭제 확인' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '삭제 확인' }));

    await waitFor(() =>
      expect(archiveServices.deleteArchiveAttachment).toHaveBeenCalledWith(31, 12),
    );
  });

  it('opens file picker and uploads selected files immediately', async () => {
    renderArchive();
    const upload = await screen.findByLabelText('자료 파일 선택');
    const first = new File(['first'], 'first.pdf', { type: 'application/pdf' });
    const second = new File(['second'], 'second.pdf', {
      type: 'application/pdf',
    });

    fireEvent.change(upload, { target: { files: [first, second] } });

    await waitFor(() =>
      expect(archiveServices.uploadArchiveFile).toHaveBeenCalledTimes(2),
    );
    expect(archiveServices.uploadArchiveFile).toHaveBeenNthCalledWith(
      1,
      first,
      undefined,
    );
    expect(archiveServices.uploadArchiveFile).toHaveBeenNthCalledWith(
      2,
      second,
      undefined,
    );
  });
});

it('shows all three breadcrumb levels for the archive page', async () => {
  renderArchive();

  expect(
    screen.getByText('그룹웨어 > 커뮤니티 > 자료실'),
  ).toBeInTheDocument();
  await screen.findByText('업무 가이드.pdf');
});

describe('통합검색에서 연 자료실 게시글', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    archiveServices.getSystemDate.mockResolvedValue('2026-12-31');
    archiveServices.fetchCommonCodeGroups.mockResolvedValue([{ id: 8, groupCode: 'WF_ARCHIVE_CATEGORY', useAt: 'Y' }]);
    archiveServices.fetchCommonCodeItems.mockResolvedValue([]);
    archiveServices.fetchArchiveFiles.mockResolvedValue({ resultCnt: 2, resultList: [
      { boardFileId: 1, postId: 11, fileName: '대상자료.pdf' },
      { boardFileId: 2, postId: 12, fileName: '다른자료.pdf' },
    ] });
  });

  it('그 게시글의 파일만 보여 주고 전체 보기로 해제한다', async () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: '/', state: { shortLinkDetail: { paramName: 'archivePostId', contentId: 11 } } }]}>
        <DashboardContent selectedModule={moduleItem} currentMenuName="자료실" currentPageKey="archive"
          breadcrumbItems={['그룹웨어', '자료실']} content={{ title: '자료실', description: '', cards: [], items: [] }}
          selectedMenuPermissions={adminPermissions} />
      </MemoryRouter>,
    );
    const grid = await archiveGrid();
    expect(await grid.findByText('대상자료.pdf')).toBeInTheDocument();
    await waitFor(() => expect(grid.queryByText('다른자료.pdf')).not.toBeInTheDocument());
    expect(screen.getByText('검색한 게시글의 파일만 표시합니다.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '전체 보기' }));
    expect(await (await archiveGrid()).findByText('다른자료.pdf')).toBeInTheDocument();
  });
});
