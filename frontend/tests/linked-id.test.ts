import { describe, expect, it } from 'vitest';
import { readLinkedId } from '../src/shared/utils/linkedId';

describe('readLinkedId', () => {
  it('양의 정수만 읽는다', () => {
    expect(readLinkedId({ receiptId: 9 }, 'receiptId')).toBe(9);
  });

  it('숫자가 아닌 값·0·음수·소수는 null이다', () => {
    expect(readLinkedId({ receiptId: '9' }, 'receiptId')).toBeNull();
    expect(readLinkedId({ receiptId: 0 }, 'receiptId')).toBeNull();
    expect(readLinkedId({ receiptId: -3 }, 'receiptId')).toBeNull();
    expect(readLinkedId({ receiptId: 1.5 }, 'receiptId')).toBeNull();
  });

  it('state가 객체가 아니거나 키가 없으면 null이다', () => {
    expect(readLinkedId(null, 'receiptId')).toBeNull();
    expect(readLinkedId(undefined, 'receiptId')).toBeNull();
    expect(readLinkedId('9', 'receiptId')).toBeNull();
    expect(readLinkedId({}, 'receiptId')).toBeNull();
  });
});
