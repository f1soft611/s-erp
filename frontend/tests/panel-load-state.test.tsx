import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PanelLoadState } from '../src/shared/components/feed/PanelLoadState';
import { PostDetailPanel } from '../src/shared/components/feed/PostDetailPanel';
import { toPanelLoadError, type PanelLoadError } from '../src/shared/hooks/useInitialLoadState';
import { ApiNetworkError, ApiResponseError } from '../src/shared/services/apiErrors';

describe('toPanelLoadError', () => {
  it.each([
    [new ApiResponseError('missing', 404), 'notFound'],
    [new ApiResponseError('denied', 403), 'forbidden'],
    [new ApiNetworkError(), 'network'],
    [new ApiResponseError('expired', 401), 'authentication'],
    [new ApiResponseError('boom', 500), 'server'],
    [new Error('unknown'), 'server'],
  ])('%s -> %s', (cause, expected) => {
    expect(toPanelLoadError(cause)).toBe(expected);
  });
});

describe('PanelLoadState', () => {
  it.each<[PanelLoadError, string, boolean]>([
    ['network', '서버에 연결하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.', true],
    ['server', '정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.', true],
    ['authentication', '로그인이 필요합니다. 다시 로그인해 주세요.', false],
    ['forbidden', '조회 권한이 없습니다. 접근 권한을 확인해 주세요.', false],
    ['notFound', '삭제되었거나 존재하지 않는 문서입니다.', false],
  ])('%s shows text and retry=%s', (kind, text, retry) => {
    const onRetry = vi.fn();
    render(<PanelLoadState error={kind} label="수주 상세" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent(text);
    const button = screen.queryByRole('button', { name: '수주 상세 다시 불러오기' });
    expect(Boolean(button)).toBe(retry);
    if (button) {
      fireEvent.click(button);
      expect(onRetry).toHaveBeenCalledTimes(1);
    }
  });

  it('omits the retry button without onRetry', () => {
    render(<PanelLoadState error="network" label="수주 상세" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('PostDetailPanel loadError', () => {
  it('keeps the header, hides children and spinner', () => {
    const onClose = vi.fn();
    render(
      <PostDetailPanel title="수주 상세" onClose={onClose} isLoading loadError="notFound" bordered>
        <div>본문</div>
      </PostDetailPanel>,
    );
    expect(screen.getByRole('heading', { name: '수주 상세' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '상세 닫기' }));
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('삭제되었거나 존재하지 않는 문서입니다.');
    expect(screen.queryByText('본문')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByTestId('post-detail-panel-card')).toBeNull();
  });

  it('passes retry through with the title as label', () => {
    const onRetry = vi.fn();
    render(
      <PostDetailPanel title="수주 상세" onClose={() => undefined} loadError="server" onRetry={onRetry}>
        <div>본문</div>
      </PostDetailPanel>,
    );
    fireEvent.click(screen.getByRole('button', { name: '수주 상세 다시 불러오기' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('default without loadError is unchanged', () => {
    render(<PostDetailPanel onClose={() => undefined}><div>본문</div></PostDetailPanel>);
    expect(screen.getByText('본문')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
