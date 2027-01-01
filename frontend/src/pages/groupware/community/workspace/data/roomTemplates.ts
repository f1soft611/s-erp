import { newKey } from '../../works/components/ColumnDefinitionList';
import type { WorkspaceField, WorkspaceRoom } from '../types/workspace.types';

type FieldSpec = { name: string; type: WorkspaceField['type']; required?: boolean; options?: string[]; role?: Role };
type Role = 'assigneeFieldKey' | 'startFieldKey' | 'endFieldKey' | 'progressFieldKey';

export type RoomTemplate = {
  id: string;
  name: string;
  hint: string;
  color: string;
  defaultView: WorkspaceRoom['defaultView'];
  statuses: Array<[name: string, color: string]>;
  fields: FieldSpec[];
};

const GRAY = '#90a4ae';
const BLUE = '#42a5f5';
const AMBER = '#ffa726';
const GREEN = '#66bb6a';

/** 새 방을 만들 때 고르는 시작 틀. 만든 뒤에는 방 설정에서 자유롭게 바꾼다. */
export const ROOM_TEMPLATES: RoomTemplate[] = [
  {
    id: 'inspection', name: '설비 점검', hint: '점검 예정일과 결과를 남깁니다', color: '#1e88e5', defaultView: 'kanban',
    statuses: [['점검 예정', GRAY], ['점검 중', BLUE], ['조치 필요', AMBER], ['완료', GREEN]],
    fields: [
      { name: '설비명', type: 'TEXT', required: true },
      { name: '점검 구분', type: 'SELECT', options: ['정기', '수시', '긴급'] },
      { name: '담당자', type: 'USER', role: 'assigneeFieldKey' },
      { name: '점검 예정일', type: 'DATE', role: 'startFieldKey' },
      { name: '완료 예정일', type: 'DATE', role: 'endFieldKey' },
    ],
  },
  {
    id: 'claim', name: '클레임 접수', hint: '접수부터 처리까지 추적합니다', color: '#e53935', defaultView: 'kanban',
    statuses: [['접수', GRAY], ['원인 분석', AMBER], ['처리 중', BLUE], ['완료', GREEN]],
    fields: [
      { name: '고객사', type: 'TEXT', required: true },
      { name: '유형', type: 'SELECT', options: ['품질', '납기', '포장', '기타'] },
      { name: '담당자', type: 'USER', role: 'assigneeFieldKey' },
      { name: '접수일', type: 'DATE', role: 'startFieldKey' },
      { name: '처리 기한', type: 'DATE', role: 'endFieldKey' },
    ],
  },
  {
    id: 'supplies', name: '비품 신청', hint: '신청 품목과 수량을 모읍니다', color: '#8e24aa', defaultView: 'list',
    statuses: [['신청', GRAY], ['구매 중', BLUE], ['지급 완료', GREEN]],
    fields: [
      { name: '품목', type: 'TEXT', required: true },
      { name: '수량', type: 'NUMBER', required: true },
      { name: '신청 부서', type: 'DEPARTMENT' },
      { name: '필요일', type: 'DATE' },
    ],
  },
  {
    id: 'proposal', name: '개선 제안', hint: '제안을 모으고 검토합니다', color: '#43a047', defaultView: 'feed',
    statuses: [['제안', GRAY], ['검토 중', AMBER], ['채택', BLUE], ['적용 완료', GREEN]],
    fields: [
      { name: '분야', type: 'SELECT', options: ['안전', '품질', '생산성', '환경'] },
      { name: '검토자', type: 'USER', role: 'assigneeFieldKey' },
      { name: '기대 효과', type: 'TEXT' },
    ],
  },
  {
    id: 'project', name: '프로젝트 일정', hint: '담당자·기간·진행률을 간트로 봅니다', color: '#fb8c00', defaultView: 'kanban',
    statuses: [['대기', GRAY], ['진행', BLUE], ['보류', AMBER], ['완료', GREEN]],
    fields: [
      { name: '담당자', type: 'USER', required: true, role: 'assigneeFieldKey' },
      { name: '시작일', type: 'DATE', required: true, role: 'startFieldKey' },
      { name: '종료일', type: 'DATE', required: true, role: 'endFieldKey' },
      { name: '진행률', type: 'PROGRESS', role: 'progressFieldKey' },
    ],
  },
];

const NAMES = ROOM_TEMPLATES.map((template) => template.name);

/** 상태·항목·지정·색·기본 보기를 바꾼다. 권한 그룹과 직접 지은 방 이름은 그대로 둔다. template 이 없으면 빈 방. */
export function applyTemplate(room: WorkspaceRoom, template: RoomTemplate | null): WorkspaceRoom {
  const {
    color: _color, fields: _fields, assigneeFieldKey: _a, startFieldKey: _s, endFieldKey: _e, progressFieldKey: _p, ...rest
  } = room;
  const typed = room.name.trim() !== '' && !NAMES.includes(room.name);
  if (!template) return { ...rest, name: typed ? room.name : '', columns: [], defaultView: 'feed' };

  const roles: Partial<Record<Role, string>> = {};
  const fields: WorkspaceField[] = template.fields.map((spec) => {
    const key = newKey();
    if (spec.role) roles[spec.role] = key;
    return {
      key,
      name: spec.name,
      type: spec.type,
      required: Boolean(spec.required),
      bulkEdit: spec.type !== 'TEXT' && spec.type !== 'NUMBER' && spec.type !== 'PROGRESS',
      options: (spec.options ?? []).map((name) => ({ id: newKey(), name })),
      autoFromKey: '',
    };
  });
  return {
    ...rest,
    ...roles,
    name: typed ? room.name : template.name,
    color: template.color,
    defaultView: template.defaultView,
    columns: template.statuses.map(([name, color]) => ({ id: `col-${newKey()}`, name, color })),
    fields,
  };
}
