import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppRouter from '../src/routes/AppRouter';
import { AppSettingsProvider } from '../src/shared/context/AppSettingsContext';

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(
    JSON.stringify({ resultCode: 200, result: { available: false } }), { status: 200 })));
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.querySelector('meta[name="robots"]')?.remove();
});

describe('shared document route', () => {
  it('opens /share/:token without a login and calls the public API without credentials', async () => {
    render(
      <AppSettingsProvider>
        <MemoryRouter initialEntries={['/share/abc123']}>
          <AppRouter />
        </MemoryRouter>
      </AppSettingsProvider>,
    );

    expect(await screen.findByText(/열 수 없는 링크입니다/)).toBeInTheDocument();
    const fetchMock = vi.mocked(fetch);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit | undefined];
    expect(url).toContain('/api/public/shares/abc123');
    expect(JSON.stringify(init?.headers ?? {})).not.toMatch(/authorization/i);
  });
});
