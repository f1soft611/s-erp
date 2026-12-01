import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchPickerCustomers,
  fetchPickerKind1Options,
  normalizePickerCustomer,
  normalizePickerKind1,
} from '../src/shared/components/customer-picker/customerPicker.service';

const apiMocks = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => apiMocks);

beforeEach(() => {
  vi.clearAllMocks();
  apiMocks.apiGet.mockResolvedValue({ resultList: [] });
});

const urlOf = () => new URL(apiMocks.apiGet.mock.calls[0][0] as string, 'http://localhost');

describe('거래처 도움창 서비스', () => {
  it('조건이 없으면 쿼리 없이 조회한다', async () => {
    await fetchPickerCustomers({ keyword: '', businessKind1: null, businessKind1SystemCode: null });
    expect(apiMocks.apiGet.mock.calls[0][0]).toBe('/api/v1/co/master/customers/picker');
  });

  it('검색어는 공백을 지우고 분류1 ID를 보낸다', async () => {
    await fetchPickerCustomers({ keyword: ' 소프트 ', businessKind1: 6, businessKind1SystemCode: 'SALES' });
    expect(Object.fromEntries(urlOf().searchParams)).toEqual({ keyword: '소프트', businessKind1: '6' });
  });

  it('ID가 없으면 시스템 코드를 보낸다', async () => {
    await fetchPickerCustomers({ keyword: '', businessKind1: null, businessKind1SystemCode: 'PURCHASE' });
    expect(Object.fromEntries(urlOf().searchParams)).toEqual({ businessKind1SystemCode: 'PURCHASE' });
  });

  it('취소 신호를 그대로 넘긴다', async () => {
    const controller = new AbortController();
    await fetchPickerCustomers({ keyword: '', businessKind1: null, businessKind1SystemCode: null }, controller.signal);
    expect(apiMocks.apiGet.mock.calls[0][1]).toBe(controller.signal);
  });

  it('목록 응답 모양이 다르면 오류로 처리한다', async () => {
    apiMocks.apiGet.mockResolvedValueOnce({});
    await expect(fetchPickerCustomers({ keyword: '', businessKind1: null, businessKind1SystemCode: null }))
      .rejects.toThrow('거래처 목록 응답');
    apiMocks.apiGet.mockResolvedValueOnce({});
    await expect(fetchPickerKind1Options()).rejects.toThrow('분류1 목록 응답');
  });

  it('분류1 선택지를 전용 경로로 조회한다', async () => {
    apiMocks.apiGet.mockResolvedValueOnce({ resultList: [{ id: '6', name: '매입처', systemCode: 'PURCHASE' }, { id: 9, name: '은행', systemCode: null }] });
    await expect(fetchPickerKind1Options()).resolves.toEqual([
      { id: 6, name: '매입처', systemCode: 'PURCHASE' },
      { id: 9, name: '은행', systemCode: null },
    ]);
    expect(apiMocks.apiGet.mock.calls[0][0]).toBe('/api/v1/co/master/customers/picker/classifications');
  });

  it('거래처 행을 정규화하고 분류가 없으면 null·빈 문자열로 준다', () => {
    expect(normalizePickerCustomer({ customerId: '5', customerCode: '000005', customerName: 'A', presidentName: null }))
      .toEqual({
        customerId: 5, customerCode: '000005', customerName: 'A', custNameAbbr: '', businessNo: '', presidentName: '',
        businessKind1: null, businessKind1Name: '', businessKind2: null, businessKind2Name: '',
      });
    expect(normalizePickerCustomer({ customerId: 5, businessKind1: '7', businessKind1Name: '매출처', businessKind2: 14 }))
      .toMatchObject({ businessKind1: 7, businessKind2: 14 });
  });

  it('ID가 올바르지 않으면 오류를 던진다', () => {
    expect(() => normalizePickerCustomer({ customerId: 'x' })).toThrow('거래처 ID');
    expect(() => normalizePickerKind1({ id: 0 })).toThrow('분류1 ID');
  });
});
