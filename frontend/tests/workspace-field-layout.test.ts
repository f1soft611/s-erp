import { describe, expect, it } from 'vitest';
import { layoutByRole } from '../src/pages/groupware/community/workspace/data/roomFields';

const fields = ['구분', '시작일', '담당자', '종료일', '진행률', '비고'].map((name) => ({ key: name, name })) as any[];

describe('지정 항목 배치', () => {
  it('담당자·진행률, 시작일·종료일 순으로 모으고 각 줄을 새로 연다', () => {
    const layout = layoutByRole(fields, { assigneeFieldKey: '담당자', progressFieldKey: '진행률', startFieldKey: '시작일', endFieldKey: '종료일' });
    expect(layout.fields.map((field) => field.name)).toEqual(['구분', '담당자', '진행률', '시작일', '종료일', '비고']);
    expect([...layout.rowStarts]).toEqual(['담당자', '시작일', '비고']);
  });

  it('지정이 없으면 순서를 바꾸지 않는다', () => {
    const layout = layoutByRole(fields, {});
    expect(layout.fields).toBe(fields);
    expect(layout.rowStarts.size).toBe(0);
  });
});
