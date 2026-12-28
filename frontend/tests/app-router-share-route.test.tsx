import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppRouter from '../src/routes/AppRouter';
import { AppSettingsProvider } from '../src/shared/context/AppSettingsContext';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(
    JSON.stringify({ resultCode: 200, result: url.includes('/short-links/')
      ? { scope: 'EXTERNAL' } : { available: false } }), { status: 200 })));
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
  document.querySelector('meta[name="robots"]')?.remove();
});

describe('shared document route', () => {
  it('distinguishes temporary rate limiting from an invalid link and can retry', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('{}', { status: 429 }));
    render(<AppSettingsProvider><MemoryRouter initialEntries={[`/s/${'A'.repeat(22)}`]}><AppRouter /></MemoryRouter></AppSettingsProvider>);
    expect(await screen.findByText('요청이 많습니다. 잠시 후 다시 시도해 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveStyle({ flex: '1', justifyContent: 'center', alignItems: 'center' });
    expect(screen.queryByText('열 수 없는 링크입니다.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText(/열 수 없는 링크입니다/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveStyle({ flex: '1', justifyContent: 'center', alignItems: 'center' });
  });

  it('distinguishes a network failure from an invalid link', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
    render(<AppSettingsProvider><MemoryRouter initialEntries={[`/s/${'A'.repeat(22)}`]}><AppRouter /></MemoryRouter></AppSettingsProvider>);
    expect(await screen.findByText('링크를 확인하지 못했습니다. 다시 시도해 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('shows the racing loading screen while the link scope is pending', async () => {
    let resolve!: (value: Response) => void;
    vi.mocked(fetch).mockReturnValue(new Promise((done) => { resolve = done; }));
    render(<AppSettingsProvider><MemoryRouter initialEntries={[`/s/${'A'.repeat(22)}`]}><AppRouter /></MemoryRouter></AppSettingsProvider>);
    expect(screen.getByTestId('share-link-loading').querySelector('.bs-mark .bs-lap')).toBeInTheDocument();
    resolve(new Response(JSON.stringify({ resultCode: 200, result: { scope: null } }), { status: 200 }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('share-link-loading')).not.toBeInTheDocument();
  });

  it('opens /s/:token without a login and calls the public API without credentials', async () => {
    const token = 'A'.repeat(22);
    render(
      <AppSettingsProvider>
        <MemoryRouter initialEntries={[`/s/${token}`]}>
          <AppRouter />
        </MemoryRouter>
      </AppSettingsProvider>,
    );

    expect(await screen.findByText(/열 수 없는 링크입니다/)).toBeInTheDocument();
    const fetchMock = vi.mocked(fetch);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(expect.arrayContaining([
      expect.stringContaining(`/api/public/short-links/${token}`),
      expect.stringContaining(`/api/public/shares/${token}`),
    ]));
    for (const [, init] of fetchMock.mock.calls as [string, RequestInit | undefined][]) {
      expect(JSON.stringify(init?.headers ?? {})).not.toMatch(/authorization/i);
    }
  });

  it('requires login for internal links', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(
      JSON.stringify({ resultCode: 200, result: { scope: 'INTERNAL' } }), { status: 200 },
    ));
    render(
      <AppSettingsProvider>
        <MemoryRouter initialEntries={[`/s/${'A'.repeat(22)}`]}>
          <AppRouter />
        </MemoryRouter>
      </AppSettingsProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'F1-ERP' })).toBeInTheDocument();
  });

  it('returns to the short link after a forced password-change logout and new login', async () => {
    const path = `/s/${'A'.repeat(22)}`;
    window.sessionStorage.setItem('s-erp-short-link-return', path);
    window.localStorage.setItem('s-erp-auth', JSON.stringify({
      accessToken: 'test', expiresAt: '2099-01-01T00:00:00Z',
    }));
    vi.mocked(fetch).mockImplementation(async (url) => {
      if (String(url).includes('/api/public/short-links/')) {
        return new Response(JSON.stringify({ resultCode: 200, result: { scope: 'INTERNAL' } }), { status: 200 });
      }
      return new Promise<Response>(() => {});
    });
    function Location() {
      return <div data-testid="location">{useLocation().pathname}</div>;
    }
    render(<AppSettingsProvider><MemoryRouter initialEntries={['/login']}><Location /><AppRouter /></MemoryRouter></AppSettingsProvider>);
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(path));
  });
});
