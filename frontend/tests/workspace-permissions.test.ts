import { describe, expect, it } from 'vitest';
import { can } from '../src/pages/groupware/community/workspace/data/workspacePermissions';

// 방 권한 수준은 서버가 판정해 room.myLevel로 내려준다. 화면은 필요한 수준 이상인지만 비교한다.
describe('workspace permissions', () => {
  it('treats levels as cumulative', () => {
    expect(can('write', 'read')).toBe(true);
    expect(can('admin', 'write')).toBe(true);
    expect(can('admin', 'admin')).toBe(true);
    expect(can('read', 'write')).toBe(false);
    expect(can('write', 'admin')).toBe(false);
  });

  it('denies when the server gave no level', () => {
    expect(can(null, 'read')).toBe(false);
    expect(can(undefined, 'read')).toBe(false);
  });
});
