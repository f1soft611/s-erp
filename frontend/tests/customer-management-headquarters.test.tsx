import { renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { F1GridChanges } from '../src/shared/components/f1-grid';
import {
  createCustomerColumns,
  createCustomerRow,
} from '../src/pages/co/master/customers/data/customerGridData';
import { useCustomerManagement } from '../src/pages/co/master/customers/hooks/useCustomerManagement';
import {
  fetchCustomers,
  normalizeCustomerRow,
} from '../src/pages/co/master/customers/services/customerManagement.service';
import type { CustomerRow } from '../src/pages/co/master/customers/types/customerManagement.types';
import { firstHeadquartersNames } from '../src/pages/co/master/customers/utils/headquarters';
import { NotificationProvider } from '../src/shared/context/NotificationContext';
import { buildGridFormSections } from '../src/shared/components/f1-grid/form/GridFormModel';

const apiMocks = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiPut: vi.fn() }));
vi.mock('../src/shared/services/apiClient', () => apiMocks);

const baseRow = (patch: Partial<CustomerRow> = {}): CustomerRow => ({
  ...createCustomerRow(), customerId: 12, customerCode: '000012', customerName: 'Acme', ...patch,
});
const changes = (patch: Partial<F1GridChanges<CustomerRow>>): F1GridChanges<CustomerRow> => ({
  insertedRows: [], updatedRows: [], deletedRows: [], ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('customer management extended fields', () => {
  it('labels the classification columns as 분류1/분류2', () => {
    const headers = createCustomerColumns(true).map((column) => column.headerName);
    expect(headers).toEqual(expect.arrayContaining(['분류1', '분류2']));
    expect(headers.join(' ')).not.toMatch(/대분류|소분류/);
  });

  it('defaults a new customer country to Korea', () => {
    expect(createCustomerRow().countryCode).toBe('KOR');
  });

  it('lays out the contact group as postcode/address, detail address with English address, then phones', () => {
    const sections = buildGridFormSections(createCustomerColumns(true), createCustomerRow());
    const contact = sections.find((section) => section.group === '연락처');
    expect(contact?.fields.map((field) => [String(field.field), field.span])).toEqual([
      ['postCode', 1],
      ['address', 2],
      ['addressDetail', 1],
      ['addressEng', 2],
      ['telephoneNo', 1],
      ['telephoneNo2', 1],
      ['facsimileNo', 1],
      ['emailAddress', 1],
      ['taxInvoiceEmail', 1],
    ]);
  });

  it('puts the English name, country and sales manager in the basic group', () => {
    const sections = buildGridFormSections(createCustomerColumns(true), createCustomerRow());
    const basic = sections.find((section) => section.group === '기본정보');
    expect(basic?.fields.map((field) => String(field.field))).toEqual([
      'customerName', 'custNameEng', 'custNameAbbr', 'useAt', 'businessKind1', 'businessKind2',
      'countryCode', 'salesManagerUserId',
    ]);
  });

  it('opens the postcode search from both postcode and address and rejects typing', () => {
    const onOpenPostcodePicker = vi.fn();
    const columns = createCustomerColumns(true, undefined, { onOpenPostcodePicker });
    const apply = vi.fn();
    const row = baseRow();
    for (const field of ['postCode', 'address']) {
      const column = columns.find((candidate) => candidate.field === field)!;
      expect(column.type).toBe('code');
      expect(column.onOpenCodePicker?.(row, apply)).toBeUndefined();
      expect(() => column.onValueChange?.(row, 'x')).toThrow('주소 검색');
    }
    expect(onOpenPostcodePicker).toHaveBeenCalledTimes(2);
    expect(onOpenPostcodePicker).toHaveBeenCalledWith(row, apply);
  });

  it('shows the sales manager name and opens the employee picker', () => {
    const onOpenSalesManagerPicker = vi.fn();
    const column = createCustomerColumns(true, undefined, { onOpenSalesManagerPicker })
      .find((candidate) => candidate.field === 'salesManagerUserId')!;
    const row = baseRow({ salesManagerUserId: 7, salesManagerUserName: '김영업' });
    expect(column.getValue?.(row)).toBe('김영업');
    const apply = vi.fn();
    column.onOpenCodePicker?.(row, apply);
    expect(onOpenSalesManagerPicker).toHaveBeenCalledWith(row, apply);
    expect(() => column.onValueChange?.(row, 'x')).toThrow('사원 선택');
  });

  it('serves the country options and validates the e-mail format', () => {
    const countryOptions = [{ value: 'KOR', label: '대한민국' }, { value: 'JPN', label: '일본' }];
    const columns = createCustomerColumns(true, undefined, { countryOptions });
    expect(columns.find((column) => column.field === 'countryCode')?.options).toEqual(countryOptions);
    const validate = columns.find((column) => column.field === 'emailAddress')!.validate!;
    const row = baseRow();
    expect(validate('', row)).toBe(true);
    expect(validate('sales@acme.com', row)).toBe(true);
    expect(validate('not-an-email', row)).toBe('이메일 형식이 올바르지 않습니다.');
  });

  it('normalizes the new fields from the API row', () => {
    const row = normalizeCustomerRow({
      customerId: 5, useAt: 'Y', customerName: 'Acme', custNameEng: 'Acme Inc', countryCode: 'JPN',
      addressDetail: '999호', addressEng: '1 Main St', telephoneNo2: '02-111-2222', emailAddress: 'a@b.co',
      salesManagerUserId: '7', salesManagerUserName: '김영업', businessKind1SystemCode: 'HQ',
    });
    expect(row).toMatchObject({
      custNameEng: 'Acme Inc', countryCode: 'JPN', addressDetail: '999호', addressEng: '1 Main St', telephoneNo2: '02-111-2222',
      emailAddress: 'a@b.co', salesManagerUserId: 7, salesManagerUserName: '김영업',
      businessKind1SystemCode: 'HQ',
    });
    expect(normalizeCustomerRow({ customerId: 5, useAt: 'Y' }).salesManagerUserId).toBeNull();
  });

  it('sends the new search conditions to the list request', async () => {
    apiMocks.apiGet.mockResolvedValue({ resultList: [] });
    await fetchCustomers({ businessKind1: 5, businessKind2: 6, countryCode: ' KOR ', salesManagerName: ' 김 ' });
    const url = new URL(apiMocks.apiGet.mock.calls[0][0] as string, 'http://localhost');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      businessKind1: '5', businessKind2: '6', countryCode: 'KOR', salesManagerName: '김',
    });
  });

  it('saves the new fields in the batch payload', async () => {
    apiMocks.apiGet.mockResolvedValue({ resultList: [] });
    apiMocks.apiPost.mockResolvedValue({ item: { customers: [], rowIdMappings: {} } });
    const { result } = renderHook(() => useCustomerManagement(), {
      wrapper: ({ children }: PropsWithChildren) => <NotificationProvider>{children}</NotificationProvider>,
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    const row = baseRow({
      customerId: 'new-1', customerCode: '', custNameEng: ' Acme Inc ', countryCode: 'KOR',
      addressDetail: ' 999호 ', addressEng: '1 Main St', telephoneNo2: '02-111-2222', emailAddress: ' a@b.co ', salesManagerUserId: 7,
    });
    await result.current.saveChanges(changes({ insertedRows: [row] }), (saved) => saved.map(({ row: item }) => item));
    const payload = apiMocks.apiPost.mock.calls[0][1] as { customers: { insertedRows: Array<Record<string, unknown>> } };
    expect(payload.customers.insertedRows[0]).toMatchObject({
      custNameEng: 'Acme Inc', countryCode: 'KOR', addressDetail: '999호', addressEng: '1 Main St', telephoneNo2: '02-111-2222',
      emailAddress: 'a@b.co', salesManagerUserId: 7,
    });
  });
});

describe('first headquarters designation', () => {
  const hq = { businessKind1: 5, businessKind1SystemCode: 'HQ' };

  it('asks only for customers that become the headquarters in this save', () => {
    const saved = [baseRow({ customerId: 1, customerName: '기존 본사', ...hq }), baseRow({ customerId: 2 })];
    const result = firstHeadquartersNames(changes({
      updatedRows: [
        baseRow({ customerId: 1, customerName: '기존 본사', ...hq }),
        baseRow({ customerId: 2, customerName: '신규 지정', ...hq }),
        baseRow({ customerId: 3, customerName: '일반' }),
      ],
      insertedRows: [baseRow({ customerId: 'new-1', customerName: ' ', ...hq })],
    }), saved);
    expect(result).toEqual(['새 거래처', '신규 지정']);
  });

  it('returns nothing when no row is designated as the headquarters', () => {
    expect(firstHeadquartersNames(changes({ updatedRows: [baseRow()] }), [baseRow()])).toEqual([]);
  });
});
