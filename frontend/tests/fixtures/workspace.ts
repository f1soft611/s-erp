import type {
  WorkspaceAttachment,
  WorkspaceComment,
  WorkspacePost,
  WorkspaceRoom,
} from '../../src/pages/groupware/community/workspace/types/workspace.types';

// 테스트 전용 데이터. 운영 코드에는 샘플 데이터가 없다(서버가 방·글을 준다).
export const USER_NAMES: Record<string, string> = { u1: '김민수', u2: '이서연', u3: '박지훈', u4: '최유리', u5: '정하늘' };

const member = (userId: string) => ({ kind: 'user' as const, userId, name: USER_NAMES[userId] });

export const attachment = (fileId: string, name: string, size: number, type: string): WorkspaceAttachment => ({
  fileId,
  name,
  size,
  type,
  downloadUrl: `/api/v1/groupware/workspace/posts/1/attachments/${fileId}/download`,
});

const comment = (id: string, authorId: string, body: string, createdAt: string, replies: WorkspaceComment[] = []): WorkspaceComment => ({
  id,
  authorId,
  authorName: USER_NAMES[authorId],
  body,
  createdAt,
  replies,
});

const post = (p: Omit<WorkspacePost, 'authorName'>): WorkspacePost => ({ ...p, authorName: USER_NAMES[p.authorId] });

/** 방 권한(서버가 myLevel로 판정하는 값)은 구성원 그룹에서 계산한다: 영업 admin=u1, write=u2·u3, read=u4 / 설계 admin=u2 / 자유 admin=u1. */
export function createFixtureStore(): { rooms: WorkspaceRoom[]; posts: WorkspacePost[] } {
  return {
    rooms: [
      {
        id: '1',
        name: '영업팀 협업',
        defaultView: 'kanban',
        updatedAt: '2026-11-30T09:00:00',
        columns: [
          { id: '11', name: '요청' },
          { id: '12', name: '진행중' },
          { id: '13', name: '완료' },
        ],
        groups: [
          { id: '101', name: '영업 관리자', level: 'admin', members: [member('u1')] },
          { id: '102', name: '영업팀 전원', level: 'write', members: [member('u2'), member('u3')] },
          { id: '103', name: '타 부서(열람)', level: 'read', members: [member('u4')] },
        ],
      },
      {
        id: '2',
        name: '설계도면 공유',
        defaultView: 'feed',
        columns: [],
        groups: [
          { id: '201', name: '설계 관리자', level: 'admin', members: [member('u2')] },
          { id: '202', name: '설계팀', level: 'write', members: [member('u3'), member('u4')] },
        ],
      },
      {
        id: '3',
        name: '전사 자유게시',
        defaultView: 'feed',
        columns: [],
        groups: [
          { id: '301', name: '운영자', level: 'admin', members: [member('u1')] },
          { id: '302', name: '전 직원', level: 'write', members: [member('u2'), member('u3'), member('u4')] },
        ],
      },
    ],
    posts: [
      post({
        id: '1001',
        roomId: '1',
        title: '견적 문의 - A사',
        body: '<p>A사에서 300EA 견적 요청이 들어왔습니다. 단가 기준 확인 부탁드립니다.</p>',
        authorId: 'u2',
        createdAt: '2026-11-25T17:40:00',
        columnId: '11',
        attachments: [attachment('5001', 'A사_견적요청.xlsx', 48210, 'application/vnd.ms-excel')],
        comments: [comment('9001', 'u3', '<p>지난달 단가표 기준으로 산출해 보겠습니다.</p>', '2026-11-25T18:05:00')],
      }),
      post({
        id: '1002',
        roomId: '1',
        title: '계약서 검토',
        docNo: 'WS-20261126-0001',
        body: '<p>2차 초안을 올립니다. 3조 수정 부분 확인 부탁드립니다.</p>',
        authorId: 'u3',
        createdAt: '2026-11-26T09:12:00',
        columnId: '12',
        attachments: [attachment('5002', '계약서_v2.pdf', 312400, 'application/pdf')],
        comments: [
          comment('9002', 'u1', '<p>3조 확인했습니다. 단가 문구만 조정이 필요합니다.</p>', '2026-11-26T09:40:00', [
            comment('9003', 'u3', '<p>반영해서 v3 올리겠습니다.</p>', '2026-11-26T09:55:00'),
          ]),
        ],
      }),
      post({
        id: '1003',
        roomId: '1',
        title: '샘플 발송',
        body: '<p>B사 샘플 발송을 완료했습니다.</p>',
        authorId: 'u2',
        createdAt: '2026-11-24T14:20:00',
        columnId: '13',
        attachments: [],
        comments: [],
      }),
      post({
        id: '1004',
        roomId: '2',
        title: '조립도 Rev.C 공유',
        body: '<p>조립도 Rev.C 파일입니다. 변경 이력은 첨부 문서를 참고해 주세요.</p>',
        authorId: 'u3',
        createdAt: '2026-11-25T11:00:00',
        columnId: null,
        attachments: [
          attachment('5003', '조립도_RevC.dwg', 1843200, 'application/acad'),
          attachment('5004', '도면_미리보기.png', 5200, 'image/png'),
        ],
        comments: [],
      }),
      post({
        id: '1005',
        roomId: '3',
        title: '점심 메뉴 추천 받습니다',
        body: '<p>이번 주 점심 어디가 좋을까요?</p>',
        authorId: 'u4',
        createdAt: '2026-11-26T11:20:00',
        columnId: null,
        attachments: [],
        comments: [],
      }),
    ],
  };
}
