import { describe, expect, it } from 'vitest';
import { applyTemplate, ROOM_TEMPLATES } from '../src/pages/groupware/community/workspace/data/roomTemplates';
import type { WorkspaceRoom } from '../src/pages/groupware/community/workspace/types/workspace.types';

const blank: WorkspaceRoom = { id: 'new', name: '', defaultView: 'feed', columns: [], groups: [] };
const TYPE_OF = { assigneeFieldKey: 'USER', startFieldKey: 'DATE', endFieldKey: 'DATE', progressFieldKey: 'PROGRESS' } as const;

describe('방 템플릿', () => {
  it('모든 템플릿의 지정 항목은 종류가 맞고 이름이 겹치지 않는다', () => {
    for (const template of ROOM_TEMPLATES) {
      const room = applyTemplate(blank, template);
      expect(room.name).toBe(template.name);
      expect(room.columns.length).toBeGreaterThan(0);
      expect(new Set(room.fields?.map((field) => field.name)).size).toBe(room.fields?.length);
      for (const [key, type] of Object.entries(TYPE_OF)) {
        const value = room[key as keyof typeof TYPE_OF];
        if (value) expect(room.fields?.find((field) => field.key === value)?.type).toBe(type);
      }
    }
  });

  it('직접 지은 이름은 남기고, 빈 방을 고르면 채운 것을 비운다', () => {
    const filled = applyTemplate({ ...blank, name: '우리 팀' }, ROOM_TEMPLATES[4]);
    expect(filled.name).toBe('우리 팀');
    expect(filled.progressFieldKey).toBeTruthy();
    const cleared = applyTemplate(filled, null);
    expect(cleared).toMatchObject({ name: '우리 팀', columns: [], defaultView: 'feed' });
    expect(cleared.fields).toBeUndefined();
    expect(cleared.progressFieldKey).toBeUndefined();
  });
});
