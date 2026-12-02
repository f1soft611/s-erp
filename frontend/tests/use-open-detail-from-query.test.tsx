import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useOpenDetailFromQuery } from '../src/shared/hooks/useOpenDetailFromQuery';

function Probe({ onOpen }: { onOpen: (id: number) => void }) {
  useOpenDetailFromQuery('salesOrderId', onOpen);
  const location = useLocation();
  const type = useNavigationType();
  return (
    <div>
      <div data-testid="search">{location.search}</div>
      <div data-testid="navtype">{type}</div>
      <div data-testid="histlen">{window.history.length}</div>
    </div>
  );
}

const run = (search: string, strict = false) => {
  const onOpen = vi.fn();
  const tree = (
    <MemoryRouter initialEntries={[`/sales/order/status${search}`]}>
      <Probe onOpen={onOpen} />
    </MemoryRouter>
  );
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  const text = (id: string) =>
    view.container.querySelector(`[data-testid="${id}"]`)?.textContent;
  return { onOpen, search: () => text('search'), navType: () => text('navtype') };
};

describe('useOpenDetailFromQuery', () => {
  it('opens a short-link target from navigation state without an ID in the address', () => {
    const onOpen = vi.fn();
    const result = render(<MemoryRouter initialEntries={[{
      pathname: '/sales/order/status',
      state: { shortLinkDetail: { contentType: 'SALES_ORDER', contentId: 7, paramName: 'salesOrderId' } },
    }]}><Probe onOpen={onOpen} /></MemoryRouter>);
    expect(onOpen).toHaveBeenCalledWith(7);
    expect(result.getByTestId('search')).toHaveTextContent('');
  });

  it('hook_opensOnlyForSinglePositiveInteger', () => {
    const ok = run('?salesOrderId=7&x=1');
    expect(ok.onOpen).toHaveBeenCalledWith(7);
    expect(ok.search()).toBe('?x=1');

    for (const bad of [
      '?salesOrderId=abc',
      '?salesOrderId=0',
      '?salesOrderId=7&salesOrderId=8',
      '',
    ]) {
      const result = run(bad);
      expect(result.onOpen).not.toHaveBeenCalled();
      expect(result.search()).toBe('');
    }
  });

  it('hook_usesReplaceNavigation_andKeepsOtherParams', () => {
    const before = window.history.length;
    const ok = run('?salesOrderId=7&x=1');
    expect(ok.navType()).toBe('REPLACE');
    expect(window.history.length).toBe(before);

    const bad = run('?salesOrderId=abc&x=1');
    expect(bad.onOpen).not.toHaveBeenCalled();
    expect(bad.search()).toBe('?x=1');
    expect(bad.navType()).toBe('REPLACE');
  });

  it('hook_strictMode_opensOnce', () => {
    const result = run('?salesOrderId=7', true);
    expect(result.onOpen).toHaveBeenCalledTimes(1);
    expect(result.search()).toBe('');
  });
});
