import { HIDDEN, type FieldEntry } from './fieldEntry';

/** WORKSPACE_POST(협업공간 글) 항목명. 협업공간 화면 용어와 같은 이름을 쓴다. 키는 JSON 경로. */
export const WORKSPACE_POST_LABELS: Record<string, FieldEntry> = {
  postId: HIDDEN('게시글 ID'),
  roomId: HIDDEN('Works ID'),
  title: '제목',
  docNo: '문서번호',
  body: '내용',
  columnId: HIDDEN('칼럼 ID'),
  columnName: '상태',
  fieldValues: '항목',
  values: HIDDEN('항목 값'),
  labels: HIDDEN('항목 표시 이름'),
  writerId: HIDDEN('작성자 ID'),
  writerName: '작성자',
  writerProfileImage: HIDDEN('프로필 이미지'),
  createdAt: '등록일시',
  updatedAt: '수정일시',
  createdAtCursor: HIDDEN('등록일시 커서'),
  'attachments[]': '첨부파일',
  'attachments[].fileId': HIDDEN('파일 ID'),
  'attachments[].name': '파일명',
  'attachments[].size': '파일크기',
  'attachments[].type': '파일형식',
  'attachments[].downloadUrl': HIDDEN('다운로드 주소'),
  comments: HIDDEN('댓글'),
  'comments[]': HIDDEN('댓글'),
};
