import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MessageAttachment } from '../src/pages/groupware/messages/components/MessageAttachment';
import { CommentThread } from '../src/shared/components/feed/CommentThread';
import {
  getAttachmentExtension,
  getAttachmentIconMeta,
} from '../src/shared/components/feed/attachmentIconMeta';
import { FileView } from '../src/shared/components/view-mode/FileView';

afterEach(cleanup);

describe('첨부파일 아이콘 통일', () => {
  it.each([
    ['a.pdf', 'PictureAsPdfOutlined'],
    ['a.XLSX', 'TableChartOutlined'],
    ['a.xlsm', 'TableChartOutlined'],
    ['a.csv', 'TableChartOutlined'],
    ['a.doc', 'DescriptionOutlined'],
    ['a.hwp', 'DescriptionOutlined'],
    ['a.hwpx', 'DescriptionOutlined'],
    ['a.pptx', 'CoPresentOutlined'],
    ['a.mp4', 'VideoFileOutlined'],
    ['a.mp3', 'AudioFileOutlined'],
    ['a.json', 'CodeOutlined'],
    ['a.sql', 'StorageOutlined'],
    ['a.eml', 'EmailOutlined'],
    ['a.dwg', 'ArchitectureOutlined'],
    ['a.psd', 'BrushOutlined'],
    ['a.exe', 'SettingsApplicationsOutlined'],
    ['a.png', 'ImageOutlined'],
    ['a.gif', 'ImageOutlined'],
    ['a.webp', 'ImageOutlined'],
    ['a.zip', 'FolderZipOutlined'],
    ['a.7z', 'FolderZipOutlined'],
    ['a.txt', 'TextSnippetOutlined'],
    ['a.unknown', 'InsertDriveFileOutlined'],
    ['pdf', 'InsertDriveFileOutlined'],
  ])('%s → %s', (fileName, iconName) => {
    const Icon = getAttachmentIconMeta(fileName).icon;
    render(<Icon />);

    expect(screen.getByTestId(`${iconName}Icon`)).toBeInTheDocument();
  });

  it('확장자가 없는 파일명은 file 로 본다', () => {
    expect(getAttachmentExtension('README')).toBe('file');
  });

  it('댓글에 올리는 중인 파일도 확장자 글자 대신 아이콘으로 보여 준다', () => {
    render(<CommentThread comments={[]} onSubmitComment={vi.fn()} showComposer />);

    fireEvent.change(screen.getByLabelText('댓글 첨부파일 선택', { selector: 'input' }), {
      target: { files: [new File(['x'], '일정.xlsx')] },
    });

    expect(screen.getByTestId('attachment-icon-xlsx')).toBeInTheDocument();
    expect(screen.getByLabelText('XLSX 파일 아이콘')).toBeInTheDocument();
    expect(screen.queryByText('XLSX')).not.toBeInTheDocument();
  });

  it('파일 보기 목록도 같은 아이콘을 쓴다', () => {
    render(
      <FileView
        items={[{ id: '1', name: '계획.hwp', ownerLabel: '-', dateLabel: '-', sizeLabel: '-' }]}
        isLoading={false}
        hasNext={false}
        error=""
        onLoadMore={vi.fn()}
        onRetry={vi.fn()}
        onDownload={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('HWP 파일 아이콘')).toBeInTheDocument();
  });

  it('쪽지 첨부도 확장자에 맞는 아이콘을 쓴다', () => {
    render(
      <MessageAttachment
        attachment={{ fileId: 1, fileName: '견적.pdf', fileSize: 10, mimeType: 'application/pdf' }}
        previewFailed={false}
      />,
    );

    expect(screen.getByLabelText('PDF 파일 아이콘')).toBeInTheDocument();
  });
});
