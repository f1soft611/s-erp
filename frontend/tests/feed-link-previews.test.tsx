import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { FeedLinkPreviews } from '../src/shared/components/feed/FeedLinkPreviews';
import { loadShortLinkPreview } from '../src/shared/components/feed/shortLinkPreview';

vi.mock('../src/shared/components/feed/shortLinkPreview', () => ({ loadShortLinkPreview: vi.fn() }));

describe('shared feed link previews', () => {
  it('renders the same template for internal and external shares without opening an in-place panel', async () => {
    const doc = `${window.location.origin}/s/${'A'.repeat(22)}`;
    const notice = `${window.location.origin}/s/${'B'.repeat(21)}A`;
    vi.mocked(loadShortLinkPreview).mockImplementation(async (code) => code.startsWith('A')
      ? { label: '시스템 문서', title: '공유 문서', subtitle: '업무연락', description: '문서 설명' }
      : { label: '공지사항', title: '공유 공지', subtitle: '운영', description: '공지 설명' });
    const onOpenDocument = vi.fn();
    const onOpenNotice = vi.fn();
    const externalResolver = vi.fn().mockResolvedValue({
      siteName: 'Example', title: '웹 OG', description: '웹 설명', imageUrl: null,
    });
    render(<FeedLinkPreviews
      html={`<a href="${doc}">doc</a><a href="${notice}">notice</a><a href="https://example.com/post">web</a>`}
      resolveDocument={vi.fn()} resolveNotice={vi.fn()} resolveExternal={externalResolver}
      onOpenDocument={onOpenDocument} onOpenNotice={onOpenNotice}
    />);
    expect(await screen.findByRole('link', { name: /공유 문서/ })).toHaveAttribute('href', doc);
    expect(await screen.findByRole('link', { name: /공유 공지/ })).toHaveAttribute('href', notice);
    expect(await screen.findByRole('link', { name: '외부 링크 열기: 웹 OG' })).toHaveAttribute('target', '_blank');
    expect(onOpenDocument).not.toHaveBeenCalled();
    expect(onOpenNotice).not.toHaveBeenCalled();
    expect(externalResolver).toHaveBeenCalledOnce();
  });
});
