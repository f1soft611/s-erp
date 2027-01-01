import type { WorkspaceRoom, WorkspaceField } from '../types/workspace.types';

export type FieldValues = Record<string, unknown>;
export type FieldLabels = Record<string, string>;

export type PickedUser = { userId: number; userNm: string; departmentId?: number | null; departmentNm?: string };

const isEmpty = (value: unknown) => value === null || value === undefined || value === '';

/** 화면에 보일 값. 사용자·부서는 이름, 선택은 선택지 이름. */
export function fieldText(field: WorkspaceField, values: FieldValues, labels: FieldLabels): string {
  const value = values[field.key];
  if (isEmpty(value)) return '';
  if (field.type === 'SELECT') return field.options.find((option) => option.id === value)?.name ?? '';
  if (field.type === 'USER' || field.type === 'DEPARTMENT') return labels[field.key] ?? '';
  return String(value);
}

/** 사용자를 고르면, 그 항목을 기준으로 하는 부서 항목도 함께 채운다(업무 표와 같은 규칙). */
export function pickUser(fields: WorkspaceField[], sourceKey: string, user: PickedUser | null) {
  const values: FieldValues = { [sourceKey]: user ? user.userId : null };
  const labels: FieldLabels = { [sourceKey]: user ? user.userNm : '' };
  const firstUser = fields.find((field) => field.type === 'USER')?.key;
  fields
    .filter((field) => field.type === 'DEPARTMENT' && (field.autoFromKey || firstUser) === sourceKey)
    .forEach((field) => {
      values[field.key] = user?.departmentId ?? null;
      labels[field.key] = user?.departmentId ? (user.departmentNm ?? '') : '';
    });
  return { values, labels };
}

/** 저장 요청에 담을 값. 새 글은 입력한 값만, 수정은 바꾼 값만 보낸다(지운 값은 null). */
export function changedValues(fields: WorkspaceField[], before: FieldValues, after: FieldValues): FieldValues {
  const result: FieldValues = {};
  fields.forEach(({ key }) => {
    const next = isEmpty(after[key]) ? null : after[key];
    const previous = isEmpty(before[key]) ? null : before[key];
    if (next === previous) return;
    // 숫자도 입력한 글자로 보낸다. 화면에서 수로 바꾸면 큰 수가 반올림된다(서버가 BigDecimal 로 읽는다).
    result[key] = next;
  });
  return result;
}

type RoomRoles = Pick<WorkspaceRoom, 'assigneeFieldKey' | 'progressFieldKey' | 'startFieldKey' | 'endFieldKey'>;

/**
 * 역할을 지정한 항목을 `담당자 · 진행률`, `시작일 · 종료일` 두 줄로 모은다.
 * 첫 지정 항목이 있던 자리에 두고, `rowStarts`의 항목은 두 칸 배치에서 새 줄을 연다.
 */
export function layoutByRole(fields: WorkspaceField[], roles: RoomRoles) {
  const pairs = [[roles.assigneeFieldKey, roles.progressFieldKey], [roles.startFieldKey, roles.endFieldKey]].map((keys) =>
    keys.flatMap((key) => fields.filter((field) => field.key === key)));
  const grouped = pairs.flat();
  const first = fields.findIndex((field) => grouped.includes(field));
  if (first < 0) return { fields, rowStarts: new Set<string>() };
  const rest = fields.filter((field) => !grouped.includes(field));
  const before = fields.slice(0, first).length;
  const rowStarts = new Set(pairs.flatMap((pair) => pair.slice(0, 1).map((field) => field.key)));
  // 묶음 뒤의 첫 항목도 새 줄에서 시작해 짝이 섞이지 않게 한다.
  if (rest[before]) rowStarts.add(rest[before].key);
  return { fields: [...rest.slice(0, before), ...grouped, ...rest.slice(before)], rowStarts };
}
