import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sanitizeHtml } from '../src/shared/utils/sanitizeHtml';

describe('본문 서식 표시', () => {
  it('밑줄과 취소선 태그를 유지한다', () => {
    const html = '<p><u>밑줄</u><s>취소선</s></p>';
    expect(sanitizeHtml(html)).toBe(html);
    expect(sanitizeHtml(html, { preserveTextStyles: true })).toBe(html);
  });

  it('기울임은 한글 글꼴에서도 합성해 표시한다', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');
    expect(css).toMatch(/em\s*\{\s*font-synthesis:\s*style;\s*\}/);
  });
});
