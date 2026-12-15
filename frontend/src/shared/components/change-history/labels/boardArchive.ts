import { HIDDEN, type FieldEntry } from './fieldEntry';

/** BOARD_ARCHIVE(자료실) 항목명. 자료실 화면 용어와 같은 이름을 쓴다. 키는 JSON 경로. */
export const BOARD_ARCHIVE_LABELS: Record<string, FieldEntry> = {
  postId: HIDDEN('게시글 ID'),
  boardTypeCode: HIDDEN('게시판 구분'),
  title: '제목',
  contents: '내용',
  contentsText: HIDDEN('내용(텍스트)'),
  docNo: '문서번호',
  categoryCode: '분류',
  writerId: HIDDEN('작성자 ID'),
  writerName: '작성자',
  createdAt: '등록일시',
  updatedAt: '수정일시',
  attachmentCount: '첨부파일 수',
  'attachments[]': '첨부파일',
  'attachments[].boardFileId': HIDDEN('파일 ID'),
  'attachments[].postId': HIDDEN('게시글 ID'),
  'attachments[].fileName': '파일명',
  'attachments[].fileSize': '파일크기',
  'attachments[].mimeType': '파일형식',
  'attachments[].contentType': HIDDEN('콘텐츠 종류'),
  'attachments[].fileUsageType': HIDDEN('파일 용도'),
  'attachments[].createdAt': '등록일시',
  'attachments[].updatedAt': '수정일시',
};
