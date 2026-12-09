import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FeedLinkPreviews } from '../src/shared/components/feed/FeedLinkPreviews';
import { resolveShortLink } from '../src/shared/services/shortLink.service';
import { getStockOpening } from '../src/pages/stock/opening/create/services/stockOpening.service';

const mocks = vi.hoisted(() => ({
  resolveShortLink: vi.fn(),
  getStockOpening: vi.fn(),
}));

vi.mock('../src/shared/services/shortLink.service', () => ({
  resolveShortLink: mocks.resolveShortLink,
}));
vi.mock('../src/pages/stock/opening/create/services/stockOpening.service', () => ({
  getStockOpening: mocks.getStockOpening,
}));

const href = `${window.location.origin}/s/${'A'.repeat(22)}`;

describe('기초재고 공유 링크 댓글 미리보기', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resolveShortLink).mockResolvedValue({
      contentType: 'STOCK_OPENING',
      contentId: 42,
      destination: '/stock/opening-status?openingId=42',
    });
    vi.mocked(getStockOpening).mockResolvedValue({
      stockOpeningId: 42,
      openingNo: 'SB-20261209-0001',
      openingDt: '2026-12-09',
      useAt: 'Y',
      createdByName: '홍길동',
      createdAt: '2026-12-09 09:00:00',
      remark: '초기 실사',
      details: [],
    });
  });

  it('renders the opening document card from a copied short link', async () => {
    render(
      <FeedLinkPreviews
        html={href}
        resolveDocument={vi.fn()}
        resolveNotice={vi.fn()}
      />,
    );

    expect(await screen.findByRole('link', { name: /SB-20261209-0001/ })).toHaveAttribute('href', href);
    expect(screen.getByText('기초재고 문서')).toBeInTheDocument();
    expect(screen.getByText('홍길동')).toBeInTheDocument();
    expect(screen.getByText('초기 실사')).toBeInTheDocument();
    expect(getStockOpening).toHaveBeenCalledWith(42);
  });
});
