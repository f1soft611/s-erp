import { describe, expect, it } from 'vitest';
import { buildShareMessage } from '../src/shared/components/document-share/shareMessage';

describe('buildShareMessage', () => {
  const base = {
    docTitle: '거래명세서 TS-1',
    url: 'https://erp.example.com/share/tok123',
    code: 'ABCD2345',
    expiresAt: '2026-12-07T00:00:00',
  };

  it('puts the title, link, code and expiry into one copyable message like the mail body', () => {
    expect(buildShareMessage(base)).toBe([
      '[거래명세서 TS-1] 문서가 공유되었습니다.',
      '',
      '문서 확인 링크',
      'https://erp.example.com/share/tok123',
      '',
      '접근 코드',
      'ABCD2345',
      '',
      '유효기간: 2026-12-07 00:00 까지',
      '링크를 열고 접근 코드를 입력하면 문서를 확인하고 인쇄할 수 있습니다.',
      '접근 코드를 다른 사람에게 알려 주지 마세요.',
    ].join('\n'));
  });

  it('accepts an epoch-millisecond expiry and leaves an unparsable one as it is', () => {
    const epoch = new Date(2026, 11, 7, 9, 5).getTime();
    expect(buildShareMessage({ ...base, expiresAt: epoch })).toContain('유효기간: 2026-12-07 09:05 까지');
    expect(buildShareMessage({ ...base, expiresAt: 'soon' })).toContain('유효기간: soon 까지');
  });
});
