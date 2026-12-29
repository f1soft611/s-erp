import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyCompanyLogoChanged, useCompanyLogo } from '../src/shared/hooks/useCompanyLogo';

const apiMocks = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => apiMocks);

beforeEach(() => vi.clearAllMocks());

describe('useCompanyLogo', () => {
  it('loads the logo and follows later changes', async () => {
    apiMocks.apiGet.mockResolvedValue({ item: { logoImage: 'data:image/png;base64,AAAA' } });
    const { result } = renderHook(() => useCompanyLogo());
    await waitFor(() => expect(result.current).toBe('data:image/png;base64,AAAA'));
    expect(apiMocks.apiGet).toHaveBeenCalledExactlyOnceWith('/api/v1/co/master/company/logo');
    act(() => notifyCompanyLogoChanged(''));
    expect(result.current).toBe('');
  });

  it('stays empty so the product name shows when loading fails', async () => {
    apiMocks.apiGet.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useCompanyLogo());
    await waitFor(() => expect(apiMocks.apiGet).toHaveBeenCalled());
    expect(result.current).toBe('');
  });
});
