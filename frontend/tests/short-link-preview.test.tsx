import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { FeedLinkPreviews } from '../src/shared/components/feed/FeedLinkPreviews';
import { loadShortLinkPreview } from '../src/shared/components/feed/shortLinkPreview';

vi.mock('../src/shared/components/feed/shortLinkPreview', () => ({ loadShortLinkPreview: vi.fn() }));

describe('common short-link preview', () => {
  const href = `${window.location.origin}/s/${'A'.repeat(22)}`;

  it('uses the shared card and navigates to the short link', async () => {
    vi.mocked(loadShortLinkPreview).mockResolvedValue({
      label: '수주 문서', title: 'SO-42', subtitle: '거래처', description: '공유 내용',
    });
    render(<FeedLinkPreviews html={href} resolveDocument={vi.fn()} resolveNotice={vi.fn()} />);
    const card = await screen.findByRole('link', { name: /SO-42/ });
    expect(card).toHaveAttribute('href', href);
    expect(screen.getByText('수주 문서')).toBeInTheDocument();
    expect(screen.getByText('공유 내용')).toBeInTheDocument();
  });

  it('hides details if the link is inaccessible', async () => {
    const { ApiResponseError } = await import('../src/shared/services/apiClient');
    vi.mocked(loadShortLinkPreview).mockRejectedValue(new ApiResponseError('unavailable', 404));
    render(<FeedLinkPreviews html={href} resolveDocument={vi.fn()} resolveNotice={vi.fn()} />);
    expect(await screen.findByText('접근할 수 없거나 삭제된 공유입니다.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('allows retrying a temporary preview error', async () => {
    vi.mocked(loadShortLinkPreview).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
      label: '수주 문서', title: 'SO-42', subtitle: '', description: '',
    });
    render(<FeedLinkPreviews html={href} resolveDocument={vi.fn()} resolveNotice={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: '미리보기 다시 시도' }));
    expect(await screen.findByText('SO-42')).toBeInTheDocument();
  });

  it('does not render previews for legacy sharing URLs', () => {
    const old = `${window.location.origin}/groupware/doc/write?share=v1.${'A'.repeat(59)}`;
    const sales = `${window.location.origin}/sales/order/status?salesOrderId=42`;
    render(<FeedLinkPreviews html={`${old} ${sales}`} resolveDocument={vi.fn().mockResolvedValue(null)} resolveNotice={vi.fn()} />);
    expect(screen.queryByTestId('feed-link-previews')).not.toBeInTheDocument();
  });
});
