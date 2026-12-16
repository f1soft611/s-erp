// 협업공간 프론트 계약. 서버 응답(사양서 4.1)을 서비스 계층에서 이 형태로 바꾼다. ID는 문자열이다.

export type WorkspaceLevel = 'read' | 'write' | 'admin';
import type { CommonViewMode } from '../../../../../shared/components/view-mode/commonViewTypes';

// 공통 보기 방식(칸반·피드·리스트·파일)을 그대로 쓴다.
export type WorkspaceViewMode = CommonViewMode;

export type WorkspaceColumn = {
  id: string;
  name: string;
  /** 방 설정에서 정한 컬럼 색(#rrggbb). 없으면 기본 모양. 사용자별 색이 있으면 그쪽이 우선한다. */
  color?: string;
};

/** `name`은 서버가 내려주는 표시 이름이다(저장 요청에는 쓰지 않는다). */
export type WorkspaceMember =
  | { kind: 'user'; userId: string; name?: string }
  | { kind: 'department'; departmentId: string; name?: string };

export type WorkspaceGroup = {
  id: string;
  name: string;
  members: WorkspaceMember[];
  level: WorkspaceLevel;
};

export type WorkspaceRoom = {
  id: string;
  name: string;
  defaultView: WorkspaceViewMode;
  columns: WorkspaceColumn[];
  groups: WorkspaceGroup[];
  /** 로그인 사용자의 방 권한 수준(서버 판정). 새 방 초안에는 없다. */
  myLevel?: WorkspaceLevel;
  /** 방 설정 동시 저장 확인용(서버 값 그대로 되돌려 보낸다). */
  updatedAt?: string;
};

export type WorkspaceAttachment = {
  fileId: string;
  name: string;
  size: number;
  type: string;
  /** 내려받기 API 경로(인증이 필요해 blob으로 받아 쓴다). */
  downloadUrl: string;
};

export type WorkspaceComment = {
  id: string;
  authorId: string;
  authorName: string;
  authorProfileImage?: string | null;
  /** 서식(HTML) 본문. 옛 일반 텍스트 값도 화면에서 문단으로 변환해 보여준다. */
  body: string;
  createdAt: string;
  replies: WorkspaceComment[];
  attachments?: WorkspaceAttachment[];
  /** 삭제된 댓글. 답글 구조를 유지하려고 본문·첨부를 비우고 표시만 남긴다. */
  deleted?: boolean;
  /** 변경 이력 시스템 댓글의 종류(DOC_CREATED/DOC_UPDATED/DOC_DELETED). 사용자 댓글에는 없다. */
  systemEventType?: string;
};

export type WorkspacePost = {
  id: string;
  roomId: string;
  title: string;
  /** 문서번호(WS-YYYYMMDD-NNNN). 번호 부여 전 데이터는 없음 */
  docNo?: string | null;
  /** 서식(HTML) 본문. 옛 일반 텍스트 값도 화면에서 문단으로 변환해 보여준다. */
  body: string;
  authorId: string;
  authorName: string;
  authorProfileImage?: string | null;
  createdAt: string;
  columnId: string | null;
  attachments: WorkspaceAttachment[];
  comments: WorkspaceComment[];
  /** 서버 좋아요·북마크 요약(`tb_common_reaction`). 조회 시 서비스가 채운다. */
  likeCount?: number;
  liked?: boolean;
  bookmarked?: boolean;
};

export type WorkspaceViewPrefs = {
  hiddenColumnIds: string[];
  collapsedColumnIds: string[];
  columnOrder: string[];
  /** 사용자별로 바꾼 컬럼 색(컬럼 id -> #rrggbb). 방 설정의 색보다 우선한다. */
  columnColors: Record<string, string>;
  onlyMine: boolean;
  keyword: string;
};
