import { describe, expect, it } from 'vitest';
import {
  clearShortLinkReturnAfterPasswordChange, readShortLinkReturnAfterPasswordChange,
  resolveShortLinkReturnPath, saveShortLinkReturnAfterPasswordChange,
} from '../src/shared/utils/shortLinkPath';

describe('short link login return', () => {
  it('accepts only canonical same-origin short-link paths', () => {
    expect(resolveShortLinkReturnPath(`/s/${'A'.repeat(22)}`)).toBe(`/s/${'A'.repeat(22)}`);
    for (const value of [
      `//evil.invalid/s/${'A'.repeat(22)}`,
      `/s/${'A'.repeat(21)}B`,
      `/s/${'A'.repeat(22)}?next=https://evil.invalid`,
      null,
    ]) expect(resolveShortLinkReturnPath(value)).toBeNull();
  });

  it('accepts a short link made in a tenant database', () => {
    expect(resolveShortLinkReturnPath(`/s/7~${'A'.repeat(22)}`)).toBe(`/s/7~${'A'.repeat(22)}`);
    for (const value of [`/s/0~${'A'.repeat(22)}`, `/s/x~${'A'.repeat(22)}`, `/s/7~7~${'A'.repeat(22)}`]) {
      expect(resolveShortLinkReturnPath(value)).toBeNull();
    }
  });

  it('only persists canonical short paths and clears them after return', () => {
    const path = `/s/${'A'.repeat(22)}`;
    saveShortLinkReturnAfterPasswordChange(path);
    expect(readShortLinkReturnAfterPasswordChange()).toBe(path);
    clearShortLinkReturnAfterPasswordChange();
    expect(readShortLinkReturnAfterPasswordChange()).toBeNull();
    saveShortLinkReturnAfterPasswordChange('//evil.invalid');
    expect(readShortLinkReturnAfterPasswordChange()).toBeNull();
  });
});
