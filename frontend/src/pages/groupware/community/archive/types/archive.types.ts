export type ArchiveId = number | string;

/** 자료실 탐색기 보기 방식: 자세히(표) / 아이콘(타일). */
export type ArchiveViewMode = 'details' | 'icons';

export type ArchiveFileType =
  | 'ALL'
  | 'DOCUMENT'
  | 'SPREADSHEET'
  | 'PRESENTATION'
  | 'PDF'
  | 'IMAGE'
  | 'VIDEO'
  | 'ARCHIVE';

export type ArchiveFileSearchFilters = {
  keyword: string;
  folderCode: string;
  uploadedFrom: string;
  uploadedTo: string;
  fileType: ArchiveFileType;
  /** true면 폴더와 무관하게 내가 즐겨찾기한 파일만 조회한다. */
  bookmarkedOnly?: boolean;
};

export type ArchiveFileRow = {
  boardFileId: ArchiveId;
  postId: ArchiveId;
  fileName: string;
  fileSize?: number | string | null;
  mimeType?: string | null;
  uploadedAt?: string | Date | null;
  writerId?: string | null;
  writerName?: string | null;
  /** 현재 로그인 사용자가 올린 자료인지(서버 계산). 수정·삭제 버튼 표시에 쓴다. */
  owned?: boolean;
  categoryCode?: string | null;
  /** 현재 로그인 사용자의 즐겨찾기 여부(서버 계산). */
  bookmarked?: boolean;
};

export type ArchiveFileUpdatePayload = {
  postId: ArchiveId;
  fileName: string;
  folderCode?: string | null;
};

export type ArchivePageResult = {
  resultList: ArchiveFileRow[];
  resultCnt: number;
};

export type ArchiveCategory = {
  code: string;
  name: string;
  active: boolean;
};

type ArchiveBrowserRowBase = {
  rowKey: string;
  parentId: string | null;
  name: string;
  ownerName?: string | null;
  uploadedAt?: string | Date | null;
  fileSize?: number | string | null;
  mimeType?: string | null;
  folderCode?: string;
  folderName?: string;
  label?: string;
  file?: ArchiveFileRow;
  active?: boolean;
};

export type ArchiveBrowserRow =
  | (ArchiveBrowserRowBase & {
      rowType: 'section';
      label: string;
    })
  | (ArchiveBrowserRowBase & {
      rowType: 'folder';
      folderCode: string;
      folderName: string;
      active: boolean;
    })
  | (ArchiveBrowserRowBase & {
      rowType: 'file';
      file: ArchiveFileRow;
      active: boolean;
    });

// Legacy compatibility types kept temporarily for incremental migration.
export type ArchiveAttachment = {
  boardFileId: ArchiveId;
  postId: ArchiveId;
  fileName: string;
  fileSize?: number | string | null;
  contentType?: string | null;
  mimeType?: string | null;
  fileUsageType?: string | null;
};

export type ArchivePost = {
  postId: ArchiveId;
  title: string;
  contents: string;
  contentsText: string;
  categoryCode: string;
  attachmentCount: number;
  writerId?: string | null;
  writerName?: string | null;
  createdAt?: string | Date | null;
  updatedAt?: string | Date | null;
  attachments?: ArchiveAttachment[];
};

export type ArchivePostSavePayload = {
  title: string;
  contents: string;
  categoryCode: string;
};
