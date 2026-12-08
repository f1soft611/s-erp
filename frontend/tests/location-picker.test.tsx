import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet } from '../src/shared/services/apiClient';
import { LocationSelectDialog } from '../src/shared/components/location-picker';
import {
  buildLocationPickerQuery,
  fetchLocationDefaults,
  fetchPickerLocations,
  findDefaultLocation,
  formatLocationLabel,
  locationKindLabel,
} from '../src/shared/components/location-picker/locationPicker.service';
import type {
  LocationPickerFilters,
  LocationPickerRow,
} from '../src/shared/components/location-picker/locationPicker.types';

const mocks = vi.hoisted(() => ({ fetchPickerLocations: vi.fn() }));

vi.mock('../src/shared/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/services/apiClient')>();
  return { ...actual, apiGet: vi.fn() };
});

// 서비스 함수 단위 테스트는 실제 구현을, 도움창 테스트는 조회 함수만 바꿔 쓴다.
vi.mock('../src/shared/components/location-picker/locationPicker.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/shared/components/location-picker/locationPicker.service')>();
  return {
    ...actual,
    fetchPickerLocations: (...args: Parameters<typeof actual.fetchPickerLocations>) =>
      (mocks.fetchPickerLocations.getMockImplementation() ? mocks.fetchPickerLocations(...args) : actual.fetchPickerLocations(...args)),
  };
});

const apiGetMock = vi.mocked(apiGet);

// F1Grid 는 화면보다 넓으면 보이는 열만 그린다. jsdom 폭을 넓혀 모든 열을 그리게 한다.
const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 4000 });
});
afterAll(() => {
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
});

// 서버 정렬 그대로: 기본 → 그 밖에 지정 → 지정 안 됨
const ROWS: LocationPickerRow[] = [
  { locationCode: 'A-01', locationName: 'A구역 1열', assignedAt: 'Y', defaultAt: 'Y' },
  { locationCode: 'A-02', locationName: 'A구역 2열', assignedAt: 'Y', defaultAt: 'N' },
  { locationCode: 'B-01', locationName: 'B구역 1열', assignedAt: 'N', defaultAt: 'N' },
];

describe('위치 선택 도움창 서비스', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchPickerLocations.mockReset();
  });

  it('builds the picker query with the warehouse, the optional material and a trimmed keyword', () => {
    expect(buildLocationPickerQuery({ warehouseId: 3, keyword: '' })).toBe('?warehouseId=3');
    expect(buildLocationPickerQuery({ warehouseId: 3, materialId: 10, keyword: ' A ' })).toBe('?warehouseId=3&materialId=10&keyword=A');
  });

  it('calls the picker endpoint and keeps the server order', async () => {
    apiGetMock.mockResolvedValue({ resultList: [ROWS[2], ROWS[0]] });
    const controller = new AbortController();
    const rows = await fetchPickerLocations({ warehouseId: 3, materialId: 10, keyword: '' }, controller.signal);
    expect(apiGetMock).toHaveBeenCalledWith('/api/v1/co/master/locations/picker?warehouseId=3&materialId=10', controller.signal);
    expect(rows.map((row) => row.locationCode)).toEqual(['B-01', 'A-01']);
    apiGetMock.mockResolvedValue({});
    await expect(fetchPickerLocations({ warehouseId: 3, keyword: '' })).rejects.toThrow('위치 목록 응답을 확인할 수 없습니다.');
  });

  it('reads the WMS flag and the default locations, sending the material ids once each', async () => {
    apiGetMock.mockResolvedValue({
      wmsEnabled: true,
      defaults: [{ warehouseId: 3, materialId: 10, locationCode: 'A-01', locationName: 'A구역 1열' }],
    });
    expect(await fetchLocationDefaults([10, 11, 10, null])).toEqual({
      wmsEnabled: true,
      defaults: [{ warehouseId: 3, materialId: 10, locationCode: 'A-01', locationName: 'A구역 1열' }],
    });
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/co/master/locations/defaults?materialIds=10,11', undefined);
    apiGetMock.mockResolvedValue({ wmsEnabled: false });
    expect(await fetchLocationDefaults([])).toEqual({ wmsEnabled: false, defaults: [] });
    expect(apiGetMock).toHaveBeenLastCalledWith('/api/v1/co/master/locations/defaults', undefined);
    // 정책 값이 boolean true가 아니면 WMS 미사용이다.
    apiGetMock.mockResolvedValue({ wmsEnabled: 'true', defaults: [] });
    expect((await fetchLocationDefaults([])).wmsEnabled).toBe(false);
  });

  it('finds the default of a warehouse and material, otherwise 미지정', () => {
    const defaults = [{ warehouseId: 3, materialId: 10, locationCode: 'A-01', locationName: 'A구역 1열' }];
    expect(findDefaultLocation(defaults, '3', 10)).toEqual({ locationCode: 'A-01', locationName: 'A구역 1열' });
    expect(findDefaultLocation(defaults, '4', 10)).toEqual({ locationCode: '', locationName: '미지정' });
    expect(findDefaultLocation(defaults, '', 10)).toEqual({ locationCode: '', locationName: '미지정' });
    expect(findDefaultLocation(defaults, 3, null)).toEqual({ locationCode: '', locationName: '미지정' });
  });

  it('formats "코드 이름", the name only, and 미지정 for an empty code', () => {
    expect(formatLocationLabel('A-01', 'A구역 1열')).toBe('A-01 A구역 1열');
    expect(formatLocationLabel('A-01', 'A구역 1열', true)).toBe('A구역 1열');
    expect(formatLocationLabel('', '미지정')).toBe('미지정');
    expect(formatLocationLabel(null, null, true)).toBe('미지정');
    expect(locationKindLabel(ROWS[0])).toBe('기본');
    expect(locationKindLabel(ROWS[1])).toBe('지정');
    expect(locationKindLabel(ROWS[2])).toBe('');
  });
});

describe('위치 선택 도움창', () => {
  const onChange = vi.fn();
  const onClear = vi.fn();
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchPickerLocations.mockReset();
    mocks.fetchPickerLocations.mockImplementation(async (filters: LocationPickerFilters) =>
      (filters.keyword ? ROWS.filter((row) => row.locationCode.includes(filters.keyword) || row.locationName.includes(filters.keyword)) : ROWS));
  });

  function open(props: Partial<React.ComponentProps<typeof LocationSelectDialog>> = {}) {
    return render(
      <LocationSelectDialog
        open
        onClose={onClose}
        warehouseId={3}
        warehouseName="원자재창고"
        materialId={10}
        materialLabel="M-10 밀가루"
        value=""
        onChange={onChange}
        onClear={onClear}
        {...props}
      />,
    );
  }

  const list = () => within(screen.getByRole('grid', { name: '위치 목록' }));
  const cell = (name: string) => list().findByRole('gridcell', { name }, { timeout: 4000 });
  const lastFilters = () => mocks.fetchPickerLocations.mock.calls.at(-1)?.[0] as LocationPickerFilters;

  it('queries the warehouse and material and shows them read only with the current location', async () => {
    open({ value: 'A-02' });
    expect(screen.getByRole('dialog', { name: '위치 선택' })).toBeInTheDocument();
    await waitFor(() => expect(mocks.fetchPickerLocations).toHaveBeenCalledWith(
      { warehouseId: 3, materialId: 10, keyword: '' }, expect.any(AbortSignal),
    ));
    expect(screen.getByLabelText('창고')).toHaveValue('원자재창고');
    expect(screen.getByLabelText('품목')).toHaveValue('M-10 밀가루');
    expect(screen.getByLabelText('창고')).toHaveAttribute('readonly');
    await waitFor(() => expect(screen.getByLabelText('현재 위치')).toHaveValue('A-02 A구역 2열'));
  });

  it('puts the default and assigned locations on top with their kind and keeps the server order', async () => {
    open();
    for (const header of ['구분', '위치코드', '위치명']) {
      expect(await list().findByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(await cell('B구역 1열')).toBeInTheDocument();
    const codes = list().getAllByRole('gridcell')
      .map((node) => node.textContent ?? '')
      .filter((text) => /^[AB]-\d\d$/.test(text));
    expect(codes).toEqual(['A-01', 'A-02', 'B-01']);
    expect(await cell('기본')).toBeInTheDocument();
    expect(await cell('지정')).toBeInTheDocument();
    expect(screen.getByLabelText('현재 위치')).toHaveValue('미지정');
  });

  it('opens with the current value row selected so 선택 applies it', async () => {
    open({ value: 'A-02' });
    await cell('A구역 2열');
    await waitFor(() => expect(screen.getByRole('button', { name: '선택' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: '선택' }));
    expect(onChange).toHaveBeenCalledWith(ROWS[1]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps 선택 disabled until a row is selected when there is no current value', async () => {
    open();
    await cell('A구역 1열');
    expect(screen.getByRole('button', { name: '선택' })).toBeDisabled();
  });

  it('searches with the button and with Enter (form submit) using the trimmed keyword', async () => {
    open();
    await cell('A구역 1열');
    fireEvent.change(screen.getByLabelText('위치 검색'), { target: { value: ' B ' } });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(lastFilters().keyword).toBe('B'));
    expect(await cell('B구역 1열')).toBeInTheDocument();
    expect(list().queryByRole('gridcell', { name: 'A구역 1열' })).toBeNull();

    fireEvent.change(screen.getByLabelText('위치 검색'), { target: { value: 'A-02' } });
    fireEvent.submit(screen.getByLabelText('위치 검색').closest('form') as HTMLFormElement);
    await waitFor(() => expect(lastFilters().keyword).toBe('A-02'));
    expect(await cell('A구역 2열')).toBeInTheDocument();
  });

  it('aborts the previous request when the keyword changes and ignores its late result', async () => {
    let resolveFirst: (rows: LocationPickerRow[]) => void = () => undefined;
    mocks.fetchPickerLocations
      .mockImplementationOnce(() => new Promise<LocationPickerRow[]>((resolve) => { resolveFirst = resolve; }))
      .mockImplementation(async () => [ROWS[2]]);
    open();
    await waitFor(() => expect(mocks.fetchPickerLocations).toHaveBeenCalledTimes(1));
    const firstSignal = mocks.fetchPickerLocations.mock.calls[0][1] as AbortSignal;
    fireEvent.change(screen.getByLabelText('위치 검색'), { target: { value: 'B' } });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(firstSignal.aborted).toBe(true));
    expect(await cell('B구역 1열')).toBeInTheDocument();
    resolveFirst(ROWS);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(list().queryByRole('gridcell', { name: 'A구역 1열' })).toBeNull();
  });

  it('picks a row by double click once and closes', async () => {
    open();
    fireEvent.doubleClick(await cell('B구역 1열'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(ROWS[2]);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.doubleClick(await cell('A구역 1열'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('picks the selected row with Enter', async () => {
    open();
    fireEvent.click(await cell('A구역 2열'));
    fireEvent.keyDown(await cell('A구역 2열'), { key: 'Enter' });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(ROWS[1]));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('chooses 미지정 with its button and closes', async () => {
    open({ value: 'A-01' });
    await cell('A구역 1열');
    fireEvent.click(screen.getByRole('button', { name: '미지정' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes without changing the value', async () => {
    open({ value: 'A-01' });
    await cell('A구역 1열');
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    expect(onClear).not.toHaveBeenCalled();
  });

  it('shows the error of a failed query inside the dialog', async () => {
    mocks.fetchPickerLocations.mockRejectedValue(new Error('서버 오류입니다.'));
    open();
    expect(await screen.findByText('서버 오류입니다.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '위치 선택' })).toBeInTheDocument();
  });

  it('tells there is no location in use and still allows 미지정', async () => {
    mocks.fetchPickerLocations.mockResolvedValue([]);
    open();
    expect(await screen.findByText(/이 창고에 사용 중인 위치가 없습니다/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '미지정' })).toBeEnabled();
  });

  it('shows loading until the query finishes', async () => {
    let resolve: (rows: LocationPickerRow[]) => void = () => undefined;
    mocks.fetchPickerLocations.mockImplementation(() => new Promise<LocationPickerRow[]>((done) => { resolve = done; }));
    open();
    const grid = screen.getByRole('grid', { name: '위치 목록' });
    await waitFor(() => expect(grid).toHaveAttribute('aria-busy', 'true'));
    resolve(ROWS);
    await waitFor(() => expect(grid).not.toHaveAttribute('aria-busy'));
  });

  it('does not query without a warehouse and asks to pick one first', async () => {
    open({ warehouseId: null, warehouseName: '' });
    expect(screen.getByText('입고창고를 먼저 선택해 주세요.')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mocks.fetchPickerLocations).not.toHaveBeenCalled();
  });
});
