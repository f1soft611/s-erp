import { describe, expect, it } from 'vitest';
import { toOwnerCommentTree } from '../src/shared/comments/ownerCommentTree';
import {
  CHANGE_ACTION_COLORS,
  CHANGE_ACTION_LABELS,
} from '../src/shared/types/changeHistory';

const badgeOf = (eventType: string) =>
  toOwnerCommentTree([
    { commentId: 1, commentType: 'SYSTEM', eventType, content: 'x' },
  ])[0].systemEventBadge;

describe('시스템 댓글 뱃지와 변경 이력 뱃지 통일', () => {
  it('actionColors_areTheHistoryPanelValues', () => {
    expect(CHANGE_ACTION_COLORS).toEqual({
      CREATE: 'success',
      UPDATE: 'warning',
      DELETE: 'error',
    });
  });

  it.each([
    ['DOC_CREATED', 'CREATE'],
    ['DOC_UPDATED', 'UPDATE'],
    ['DOC_DELETED', 'DELETE'],
  ] as const)('%s_usesSameLabelColorAndFilledVariantAs_%s', (eventType, action) => {
    const badge = badgeOf(eventType);
    expect(badge?.label).toBe(CHANGE_ACTION_LABELS[action]);
    expect(badge?.color).toBe(CHANGE_ACTION_COLORS[action]);
    expect(badge?.variant).toBeUndefined();
  });
});
