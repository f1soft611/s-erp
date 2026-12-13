import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MaterialSelectDialog } from '../src/shared/components/material-picker';
import type {
  MaterialPickerCodeOption,
  MaterialPickerFilters,
  MaterialPickerRow,
} from '../src/shared/components/material-picker/materialPicker.types';

const mocks = vi.hoisted(() => ({ fetchPickerMaterials: vi.fn(), fetchPickerMaterialOptions: vi.fn() }));
vi.mock('../src/shared/components/material-picker/materialPicker.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/shared/components/material-picker/materialPicker.service')>()),
  fetchPickerMaterials: mocks.fetchPickerMaterials,
  fetchPickerMaterialOptions: mocks.fetchPickerMaterialOptions,
}));

// F1Grid 는 열이 많고 화면보다 넓으면 보이는 열만 그린다. jsdom 폭을 넓혀 모든 열을 그리게 한다.
const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 4000 });
});
afterAll(() => {
  if (originalClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
});

function material(overrides: Partial<MaterialPickerRow> = {}): MaterialPickerRow {
  return {
    materialId: 1, materialCode: '000001', materialName: '밀가루', materialSpec: '20KG', materialSpec2: '', unit: 'KG',
    materialTypeCode: 'RAW', materialKind: 'FOOD', materialDivisionCode: '', storeMethod: 'AMBIENT', expiryedStatus: 'MONTH', expiryedCount: 6,
    itemClsId: null, itemClsPath: '', parentAt: 'N', parentMaterialId: null, parentMaterialCode: '', parentMaterialName: '',
    warehouseCode: '', customerCode: '', customerName: '', safeInvoice: null, materialWeight: null, pkgWeight: null, pkgQty: null,
    itemBarcode: '', materialNo: '', etc: '', imageCount: 0, mapped: 'N', relatedOnly: 'N', unitPrice: null, currency: '',
    foreignUnitPrice: null, taxType: '', vatIncludedAt: '', ...overrides,
  };
}

const ROWS = [
  material(),
  material({ materialId: 2, materialCode: '000002', materialName: '설탕', materialTypeCode: 'SUB', mapped: 'Y', unitPrice: 1500, currency: 'KRW', taxType: 'TAXABLE', vatIncludedAt: 'Y' }),
  material({ materialId: 3, materialCode: '000003', materialName: '반제품 A', materialTypeCode: 'SEMI', parentAt: 'Y' }),
  material({ materialId: 4, materialCode: '000004', materialName: '완제품 A-1', materialTypeCode: 'PRODUCT', parentMaterialId: 3, parentMaterialName: '반제품 A', relatedOnly: 'Y' }),
];

const CODES: MaterialPickerCodeOption[] = [
  { groupCode: 'ITEM_TYPE', itemCode: 'RAW', itemName: '원재료' },
  { groupCode: 'ITEM_TYPE', itemCode: 'SUB', itemName: '부재료' },
  { groupCode: 'ITEM_TYPE', itemCode: 'SEMI', itemName: '반제품' },
  { groupCode: 'ITEM_TYPE', itemCode: 'PRODUCT', itemName: '제품' },
  { groupCode: 'ITEM_UNIT', itemCode: 'KG', itemName: 'kg' },
  { groupCode: 'STORE_METHOD', itemCode: 'AMBIENT', itemName: '상온' },
];

describe('품목 선택 도움창', () => {
  const onChange = vi.fn();
  const onClose = vi.fn();
  const onApply = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchPickerMaterialOptions.mockResolvedValue(CODES);
    mocks.fetchPickerMaterials.mockImplementation(async (filters: MaterialPickerFilters) => {
      const byType = filters.materialTypeCodes.length ? ROWS.filter((row) => filters.materialTypeCodes.includes(row.materialTypeCode)) : ROWS;
      return filters.keyword ? byType.filter((row) => row.materialName.includes(filters.keyword)) : byType;
    });
  });

  async function open(props: Record<string, unknown> = {}) {
    render(<MaterialSelectDialog {...({ open: true, onClose, onChange, ...props } as React.ComponentProps<typeof MaterialSelectDialog>)} />);
    await waitFor(() => expect(mocks.fetchPickerMaterials).toHaveBeenCalled());
    await waitFor(() => expect(mocks.fetchPickerMaterialOptions).toHaveBeenCalled());
  }

  const list = () => within(screen.getByRole('grid', { name: '품목 목록' }));
  const cell = (name: string | RegExp) => list().findByRole('gridcell', { name }, { timeout: 4000 });
  const typeSelect = () => screen.getByRole('combobox', { name: '품목계정' });
  const lastFilters = () => mocks.fetchPickerMaterials.mock.calls.at(-1)?.[0] as MaterialPickerFilters;
  const dialog = () => within(screen.getByRole('dialog'));

  it('열면 전체 품목을 조회하고 거래처·전체조회는 보이지 않는다', async () => {
    await open();
    expect(screen.getByRole('dialog', { name: '품목 선택' })).toBeInTheDocument();
    expect(mocks.fetchPickerMaterials).toHaveBeenCalledWith(
      { keyword: '', materialTypeCodes: [], customerId: null, tradeType: null, includeAll: false, baseDate: undefined },
      expect.anything(),
    );
    for (const header of ['No', '품목계정', '품목코드', '품목명', '품목규격', '단위', '품목유형', '보관방법', '소비기한']) {
      expect(await list().findByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(await cell('밀가루')).toBeInTheDocument();
    expect(await cell('원재료')).toBeInTheDocument();
    expect((await list().findAllByRole('gridcell', { name: '6개월' })).length).toBe(ROWS.length);
    expect(screen.queryByLabelText('거래처')).toBeNull();
    expect(screen.queryByRole('button', { name: '전체 품목 보기' })).toBeNull();
    expect(list().queryByRole('columnheader', { name: '단가등록' })).toBeNull();
  });

  it('품군에는 품군 뱃지를 보여 준다', async () => {
    await open();
    expect(await cell('반제품 A 품군')).toBeInTheDocument();
    expect(list().getAllByText('품군').length).toBeGreaterThanOrEqual(1);
    expect(await cell('완제품 A-1')).toBeInTheDocument();
  });

  it('keyword 파라미터를 통합검색칸에 채우고 처음부터 그 조건으로 조회한다', async () => {
    await open({ keyword: '설탕' });
    expect(screen.getByLabelText('품목통합검색')).toHaveValue('설탕');
    expect(mocks.fetchPickerMaterials.mock.calls[0][0]).toMatchObject({ keyword: '설탕' });
    expect(await cell('설탕')).toBeInTheDocument();
    expect(list().queryByRole('gridcell', { name: '밀가루' })).toBeNull();
  });

  it('통합검색어를 검색 버튼으로 적용하고 앞뒤 공백은 지운다', async () => {
    await open();
    fireEvent.change(screen.getByLabelText('품목통합검색'), { target: { value: ' 밀 ' } });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    await waitFor(() => expect(lastFilters().keyword).toBe('밀'));
    expect(await cell('밀가루')).toBeInTheDocument();
    expect(list().queryByRole('gridcell', { name: '설탕' })).toBeNull();
  });

  it('거래처를 주면 읽기 전용으로 보여 주고 거래처 ID·거래구분으로 조회하며 단가 열을 보여 준다', async () => {
    await open({ customer: { customerId: 9, customerCode: '000009', customerName: '동방식품' }, tradeType: '매입' });
    expect(screen.getByLabelText('거래처')).toHaveValue('동방식품');
    expect(screen.getByLabelText('거래처')).toHaveAttribute('readonly');
    expect(mocks.fetchPickerMaterials.mock.calls[0][0]).toMatchObject({ customerId: 9, tradeType: '매입', includeAll: false });
    for (const header of ['단가', '통화', '부가세구분']) {
      expect(await list().findByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    expect(await cell('1,500')).toBeInTheDocument();
    expect(await cell('TAXABLE(포함)')).toBeInTheDocument();
    expect(screen.getByText(/거래처에 단가가 등록된 품목만 보입니다/)).toBeInTheDocument();
  });

  it('거래구분이 없으면 단가 관련 열을 보여 주지 않는다', async () => {
    await open({ customer: { customerId: 9, customerName: '동방식품' } });
    await waitFor(() => expect(mocks.fetchPickerMaterials).toHaveBeenCalled());
    expect(list().queryByRole('columnheader', { name: '단가' })).toBeNull();
    expect(list().queryByRole('columnheader', { name: '통화' })).toBeNull();
    expect(list().queryByRole('columnheader', { name: '부가세구분' })).toBeNull();
    expect(mocks.fetchPickerMaterials.mock.calls[0][0].tradeType).toBeNull();
  });

  it('전체 품목 보기를 누르면 includeAll로 다시 조회하고 안내와 버튼 표시가 바뀐다', async () => {
    await open({ customer: { customerId: 9, customerName: '동방식품' }, tradeType: '매입' });
    fireEvent.click(screen.getByRole('button', { name: '전체 품목 보기' }));
    await waitFor(() => expect(lastFilters().includeAll).toBe(true));
    expect(screen.queryByText(/거래처에 단가가 등록된 품목만 보입니다/)).toBeNull();
    const toggled = screen.getByRole('button', { name: '거래처 단가품목만 보기' });
    expect(toggled).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggled);
    await waitFor(() => expect(lastFilters().includeAll).toBe(false));
  });

  it('허용 품목계정을 주면 처음부터 그 계정으로 조회하고 콤보에는 그 계정만 보인다', async () => {
    await open({ materialTypeCodes: ['RAW', 'SUB'] });
    expect(mocks.fetchPickerMaterials.mock.calls[0][0].materialTypeCodes).toEqual(['RAW', 'SUB']);
    fireEvent.mouseDown(typeSelect());
    expect(await screen.findByRole('option', { name: '원재료' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '부재료' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: '제품' })).toBeNull();
  });

  it('품목계정을 여러 개 고르면 그 계정으로 다시 조회하고 모두 지우면 허용 범위 전체로 되돌린다', async () => {
    await open({ materialTypeCodes: ['RAW', 'SUB', 'SEMI'] });
    fireEvent.mouseDown(typeSelect());
    fireEvent.click(await screen.findByRole('option', { name: '원재료' }));
    fireEvent.click(screen.getByRole('option', { name: '반제품' }));
    await waitFor(() => expect(lastFilters().materialTypeCodes).toEqual(['RAW', 'SEMI']));
    // 선택 목록이 열려 있는 동안에는 콤보박스가 접근성 트리에서 숨겨진다.
    expect(screen.getByRole('combobox', { name: '품목계정', hidden: true })).toHaveTextContent('원재료, 반제품');
    fireEvent.click(screen.getByRole('option', { name: '원재료' }));
    fireEvent.click(screen.getByRole('option', { name: '반제품' }));
    await waitFor(() => expect(lastFilters().materialTypeCodes).toEqual(['RAW', 'SUB', 'SEMI']));
  });

  it('허용 계정이 없으면 모든 계정이 콤보에 보이고 기본 표시는 전체다', async () => {
    await open();
    expect(typeSelect()).toHaveTextContent('전체');
    fireEvent.mouseDown(typeSelect());
    expect(await screen.findByRole('option', { name: '제품' })).toBeInTheDocument();
  });

  describe('품군·품규 트리 옵션', () => {
    const TREE_ROWS = [
      material({ materialId: 3, materialCode: '000003', materialName: '반제품 A', materialTypeCode: 'SEMI', parentAt: 'Y', workStandardRegistered: 'Y' }),
      material({ materialId: 4, materialCode: '000004', materialName: '완제품 A-1', materialTypeCode: 'PRODUCT', parentMaterialId: 3, parentMaterialName: '반제품 A', workStandardRegistered: 'N' }),
    ];

    it('hierarchyOnly·작업표준서 등록 여부를 서버 조건으로 보내고 기본 조회에는 보내지 않는다', async () => {
      await open({ hierarchyOnly: true, treeView: true, showWorkStandardStatus: true });
      expect(lastFilters()).toMatchObject({ hierarchyOnly: true, includeWorkStandard: true });
    });

    it('옵션을 주지 않으면 필터 키를 보내지 않고 작업표준서 열도 없다', async () => {
      await open();
      expect(lastFilters()).not.toHaveProperty('hierarchyOnly');
      expect(lastFilters()).not.toHaveProperty('includeWorkStandard');
      expect(list().queryByRole('columnheader', { name: '작업표준서' })).toBeNull();
    });

    it('품군 아래에 품규를 펼친 트리로 보여 주고 등록·미등록을 표시하며 품규를 더블클릭해 고를 수 있다', async () => {
      mocks.fetchPickerMaterials.mockResolvedValue(TREE_ROWS);
      await open({ hierarchyOnly: true, treeView: true, showWorkStandardStatus: true });
      expect(await list().findByRole('columnheader', { name: '작업표준서' })).toBeInTheDocument();
      expect(await cell(/반제품 A/)).toBeInTheDocument();
      expect(await list().findAllByRole('gridcell', { name: '등록' })).toHaveLength(1);
      expect(await list().findAllByRole('gridcell', { name: '미등록' })).toHaveLength(1);
      fireEvent.doubleClick(await cell(/완제품 A-1/));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(TREE_ROWS[1]);
    });
  });

  describe('제품 계정의 부모 문맥', () => {
    const productContext = {
      ...material({
        materialId: 29, materialCode: '000029', materialName: '검색 제외 제품 품군',
        materialTypeCode: 'PRODUCT', parentAt: 'Y', relatedOnly: 'Y',
      }),
      parentContextOnly: true,
    };
    const familyContext = material({
      materialId: 30, materialCode: '000030', materialName: '품군 A', materialTypeCode: 'SEMI', parentAt: 'Y',
    });
    const relatedProduct = material({
      materialId: 31, materialCode: '000031', materialName: '제품 A-1', materialTypeCode: 'PRODUCT',
      parentMaterialId: 30, parentMaterialName: '품군 A', relatedOnly: 'Y',
    });
    const standaloneProduct = material({
      materialId: 32, materialCode: '000032', materialName: '단독 제품', materialTypeCode: 'PRODUCT',
    });

    it.each(['셋트제품 추가', '셋트제품 교체'])('%s: 제품계정 부모 문맥은 더블클릭과 Enter로 적용할 수 없다', async (title) => {
      mocks.fetchPickerMaterials.mockResolvedValue([productContext, relatedProduct, standaloneProduct]);
      await open({ title, materialTypeCodes: ['PRODUCT'], treeView: true, includeParentContext: true });
      const contextCell = await cell(/검색 제외 제품 품군/);
      fireEvent.doubleClick(contextCell);
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.mouseDown(contextCell);
      fireEvent.click(contextCell);
      fireEvent.keyDown(contextCell, { key: 'Enter' });
      expect(onChange).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      fireEvent.doubleClick(await cell('제품 A-1'));
      expect(onChange).toHaveBeenCalledWith(relatedProduct);
    });

    it('실제 제품을 선택한 뒤 문맥 행에서 Enter를 눌러도 이전 선택을 적용하지 않는다', async () => {
      mocks.fetchPickerMaterials.mockResolvedValue([productContext, relatedProduct]);
      await open({ materialTypeCodes: ['PRODUCT'], treeView: true, includeParentContext: true });
      fireEvent.mouseDown(await cell('제품 A-1'));
      const contextCell = await cell(/검색 제외 제품 품군/);
      fireEvent.keyDown(contextCell, { key: 'Enter' });
      expect(onChange).not.toHaveBeenCalled();
    });

    it('제품계정 부모 문맥 체크와 전체선택·초기선택 적용을 막고 실제 relatedOnly 제품은 유지한다', async () => {
      mocks.fetchPickerMaterials.mockResolvedValue([productContext, relatedProduct, standaloneProduct]);
      await open({
        materialTypeCodes: ['PRODUCT'], treeView: true, includeParentContext: true,
        selectionMode: 'multiple', selected: [productContext], onApply,
      });
      expect(await screen.findByRole('checkbox', { name: '검색 제외 제품 품군 선택' })).toBeDisabled();
      fireEvent.click(screen.getByRole('checkbox', { name: '검색 제외 제품 품군 선택' }));
      fireEvent.click(screen.getByRole('button', { name: '현재 목록 전체 선택' }));
      fireEvent.click(screen.getByRole('button', { name: '적용(2건)' }));
      expect(onApply).toHaveBeenCalledWith([relatedProduct, standaloneProduct]);
    });

    it('부모 문맥 요청이 없는 기존 도움창은 제품계정 relatedOnly 선택을 유지한다', async () => {
      mocks.fetchPickerMaterials.mockResolvedValue([productContext]);
      await open({ materialTypeCodes: ['PRODUCT'], treeView: true });
      fireEvent.doubleClick(await cell(/검색 제외 제품 품군/));
      expect(onChange).toHaveBeenCalledWith(productContext);
    });

    it('부모는 문맥으로 남기고 단독 제품과 relatedOnly 제품계정 품목은 표시한다', async () => {
      mocks.fetchPickerMaterials.mockResolvedValue([familyContext, relatedProduct, standaloneProduct]);
      await open({
        materialTypeCodes: ['PRODUCT'],
        treeView: true,
        ...({ includeParentContext: true } as object),
      });

      expect(mocks.fetchPickerMaterials.mock.calls[0][0]).toHaveProperty('includeParentContext', true);
      expect(await cell(/품군 A/)).toBeInTheDocument();
      expect(await cell('제품 A-1')).toBeInTheDocument();
      expect(await cell('단독 제품')).toBeInTheDocument();

      fireEvent.doubleClick(await cell('제품 A-1'));
      expect(onChange).toHaveBeenCalledWith(relatedProduct);
    });

    it('부모가 없는 단독 제품도 더블클릭으로 적용한다', async () => {
      mocks.fetchPickerMaterials.mockResolvedValue([familyContext, relatedProduct, standaloneProduct]);
      await open({
        materialTypeCodes: ['PRODUCT'],
        treeView: true,
        ...({ includeParentContext: true } as object),
      });

      fireEvent.doubleClick(await cell('단독 제품'));
      expect(onChange).toHaveBeenCalledWith(standaloneProduct);
    });

    it('비제품 부모 문맥은 더블클릭이나 선택 후 Enter로 적용하지 않는다', async () => {
      mocks.fetchPickerMaterials.mockResolvedValue([familyContext, relatedProduct, standaloneProduct]);
      await open({
        materialTypeCodes: ['PRODUCT'],
        treeView: true,
        ...({ includeParentContext: true } as object),
      });

      const familyCell = await cell(/품군 A/);
      fireEvent.doubleClick(familyCell);
      expect(onChange).not.toHaveBeenCalled();

      fireEvent.mouseDown(familyCell);
      expect(familyCell.closest('[role="row"]')).toHaveAttribute('aria-selected', 'false');
      fireEvent.click(familyCell);
      fireEvent.keyDown(familyCell, { key: 'Enter' });
      expect(onChange).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  it('품목구분 이름을 보여 주고 작업표준서 열은 맨 앞에 둔다', async () => {
    mocks.fetchPickerMaterials.mockResolvedValue([
      material({ materialId: 5, materialCode: '000005', materialName: '선물 셋트', materialTypeCode: 'PRODUCT', materialDivisionCode: 'SET', workStandardRegistered: 'N' }),
    ]);
    await open({ treeView: true, showWorkStandardStatus: true });
    await cell('선물 셋트');
    expect(await list().findByRole('gridcell', { name: '셋트' })).toBeInTheDocument();
    const headers = list().getAllByRole('columnheader').map((header) => header.textContent?.trim());
    expect(headers.indexOf('작업표준서')).toBe(0);
    expect(headers.indexOf('품목구분')).toBeGreaterThan(headers.indexOf('품목계정'));
    expect(headers.indexOf('품목구분')).toBeLessThan(headers.indexOf('품목코드'));
  });

  it('단건: 행을 더블클릭하면 품목 정보를 한 번 돌려주고 닫는다', async () => {
    await open();
    fireEvent.doubleClick(await cell('설탕'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(ROWS[1]);
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.doubleClick(await cell('밀가루'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('단건: 행을 선택하고 Enter를 눌러도 적용되고 체크박스는 없다', async () => {
    await open();
    expect(list().queryByRole('checkbox')).toBeNull();
    fireEvent.click(await cell('반제품 A 품군'));
    fireEvent.keyDown(await cell('반제품 A 품군'), { key: 'Enter' });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(ROWS[2]));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('단건: onClear를 주면 선택 해제와 취소 버튼이 생기고 해제하면 닫는다', async () => {
    const onClear = vi.fn();
    await open({ onClear });
    fireEvent.click(screen.getByRole('button', { name: '선택 해제' }));
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('단건: onClear가 없으면 선택 해제 버튼을 보여 주지 않는다', async () => {
    await open();
    expect(screen.queryByRole('button', { name: '선택 해제' })).toBeNull();
  });

  it('조회가 실패하면 창 안에 오류를 보여 준다', async () => {
    mocks.fetchPickerMaterials.mockRejectedValueOnce(new Error('조회 실패'));
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('조회 실패');
  });

  it('공통코드 조회가 실패해도 목록은 조회하고 오류를 보여 준다', async () => {
    mocks.fetchPickerMaterialOptions.mockRejectedValueOnce(new Error('코드 실패'));
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('코드 실패');
    expect(await cell('밀가루')).toBeInTheDocument();
  });

  it('두 조회의 오류 문구가 같으면 한 번만 보여 준다', async () => {
    const errorMessage = '서버에 연결하지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.';
    let rejectMaterials: (error: Error) => void = () => undefined;
    mocks.fetchPickerMaterialOptions.mockRejectedValueOnce(new Error(errorMessage));
    mocks.fetchPickerMaterials.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectMaterials = reject; }));
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(errorMessage);
    rejectMaterials(new Error(errorMessage));
    await waitFor(() => expect(screen.getByRole('grid', { name: '품목 목록' })).not.toHaveAttribute('aria-busy', 'true'));
    expect(dialog().getAllByRole('alert')).toHaveLength(1);
    expect(dialog().getAllByText(errorMessage)).toHaveLength(1);
  });

  it('두 조회의 오류 문구가 다르면 각각 보여 준다', async () => {
    mocks.fetchPickerMaterialOptions.mockRejectedValueOnce(new Error('코드 실패'));
    mocks.fetchPickerMaterials.mockRejectedValueOnce(new Error('조회 실패'));
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);

    expect(await screen.findByText('코드 실패')).toBeInTheDocument();
    expect(await screen.findByText('조회 실패')).toBeInTheDocument();
    expect(dialog().getAllByRole('alert')).toHaveLength(2);
  });

  it('결과가 없으면 빈 안내를 보여 준다', async () => {
    mocks.fetchPickerMaterials.mockResolvedValue([]);
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);
    expect(await list().findByText('데이터가 없습니다')).toBeInTheDocument();
  });

  it('조회 중에는 로딩 상태를 보여 준다', async () => {
    mocks.fetchPickerMaterials.mockImplementation(() => new Promise(() => undefined));
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);
    expect(await screen.findByRole('grid', { name: '품목 목록' })).toHaveAttribute('aria-busy', 'true');
  });

  it('1,000건에 닿으면 좁혀 달라는 안내를 보여 준다', async () => {
    mocks.fetchPickerMaterials.mockResolvedValueOnce(
      Array.from({ length: 1000 }, (_, index) => material({ materialId: index + 1, materialCode: String(index + 1).padStart(6, '0') })));
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);
    expect(await screen.findByText('상위 1,000건만 표시합니다. 검색어나 품목계정으로 좁혀 주세요.')).toBeInTheDocument();
  });

  it('조건을 바꾸면 이전 요청의 늦은 응답은 버린다', async () => {
    let resolveFirst: (rows: MaterialPickerRow[]) => void = () => undefined;
    mocks.fetchPickerMaterials
      .mockImplementationOnce(() => new Promise<MaterialPickerRow[]>((resolve) => { resolveFirst = resolve; }))
      .mockImplementation(async () => [ROWS[1]]);
    render(<MaterialSelectDialog open onClose={onClose} onChange={onChange} />);
    await waitFor(() => expect(mocks.fetchPickerMaterials).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText('품목통합검색'), { target: { value: '설탕' } });
    fireEvent.click(screen.getByRole('button', { name: '검색' }));
    expect(await cell('설탕')).toBeInTheDocument();
    resolveFirst([ROWS[0]]);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(list().queryByRole('gridcell', { name: '밀가루' })).toBeNull();
    expect(list().getByRole('gridcell', { name: '설탕' })).toBeInTheDocument();
  });

  describe('다건 선택', () => {
    async function openMulti(extra: Record<string, unknown> = {}) {
      render(<MaterialSelectDialog {...({ open: true, onClose, selectionMode: 'multiple', onApply, ...extra } as React.ComponentProps<typeof MaterialSelectDialog>)} />);
      await list().findByRole('gridcell', { name: '밀가루' }, { timeout: 4000 });
    }
    const check = (name: string) => fireEvent.click(list().getByRole('checkbox', { name: `${name} 선택` }));

    it('체크한 품목을 선택 순서대로 적용하고 선택 건수를 보여 준다', async () => {
      await openMulti();
      expect(dialog().getByText('선택 0건')).toBeInTheDocument();
      check('설탕');
      check('밀가루');
      expect(dialog().getByText('선택 2건')).toBeInTheDocument();
      fireEvent.click(dialog().getByRole('button', { name: '적용(2건)' }));
      expect(onApply).toHaveBeenCalledTimes(1);
      expect(onApply).toHaveBeenCalledWith([ROWS[1], ROWS[0]]);
      expect(onClose).toHaveBeenCalled();
    });

    it('더블클릭으로는 적용하지 않고 취소하면 적용 콜백을 부르지 않는다', async () => {
      await openMulti();
      fireEvent.doubleClick(list().getByRole('gridcell', { name: '밀가루' }));
      expect(onApply).not.toHaveBeenCalled();
      check('밀가루');
      fireEvent.click(dialog().getByRole('button', { name: '취소' }));
      expect(onApply).not.toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });

    it('검색을 바꿔도 이미 고른 품목은 선택이 유지되고 적용에 포함된다', async () => {
      await openMulti();
      check('밀가루');
      fireEvent.change(screen.getByLabelText('품목통합검색'), { target: { value: '설탕' } });
      fireEvent.click(screen.getByRole('button', { name: '검색' }));
      await waitFor(() => expect(list().queryByRole('gridcell', { name: '밀가루' })).toBeNull());
      check('설탕');
      expect(dialog().getByText('선택 2건')).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('품목통합검색'), { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: '검색' }));
      await list().findByRole('gridcell', { name: '밀가루' });
      expect(list().getByRole('checkbox', { name: '밀가루 선택' })).toBeChecked();
      fireEvent.click(dialog().getByRole('button', { name: '적용(2건)' }));
      expect(onApply.mock.calls[0][0].map((item: MaterialPickerRow) => item.materialName)).toEqual(['밀가루', '설탕']);
    });

    it('초기 선택을 체크해 두고 선택 해제·현재 목록 전체 선택·0건 적용을 지원한다', async () => {
      await openMulti({ selected: [ROWS[0]] });
      expect(list().getByRole('checkbox', { name: '밀가루 선택' })).toBeChecked();
      expect(dialog().getByText('선택 1건')).toBeInTheDocument();
      fireEvent.click(dialog().getByRole('button', { name: '현재 목록 전체 선택' }));
      expect(dialog().getByText('선택 4건')).toBeInTheDocument();
      fireEvent.click(dialog().getByRole('button', { name: '선택 해제' }));
      expect(dialog().getByText('선택 0건')).toBeInTheDocument();
      fireEvent.click(dialog().getByRole('button', { name: '적용(0건)' }));
      expect(onApply).toHaveBeenCalledWith([]);
    });

    it('최대 선택 건수를 넘기려 하면 안내 줄에 알리고 전체 선택도 한도까지만 채운다', async () => {
      await openMulti({ maxSelect: 2 });
      fireEvent.click(dialog().getByRole('button', { name: '현재 목록 전체 선택' }));
      expect(dialog().getByText('선택 2건')).toBeInTheDocument();
      expect(dialog().getByRole('alert')).toHaveTextContent('최대 2건까지 선택할 수 있습니다.');
      check('반제품 A');
      expect(dialog().getByText('선택 2건')).toBeInTheDocument();
      check('밀가루');
      expect(dialog().getByText('선택 1건')).toBeInTheDocument();
      expect(dialog().queryByRole('alert')).toBeNull();
    });

    it('다건에서는 단일용 선택 해제 버튼이 없고 다시 열면 초기 선택으로 돌아간다', async () => {
      const view = render(<MaterialSelectDialog open onClose={onClose} selectionMode="multiple" onApply={onApply} />);
      await list().findByRole('gridcell', { name: '밀가루' }, { timeout: 4000 });
      check('밀가루');
      expect(dialog().getByText('선택 1건')).toBeInTheDocument();
      view.rerender(<MaterialSelectDialog open={false} onClose={onClose} selectionMode="multiple" onApply={onApply} />);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      view.rerender(<MaterialSelectDialog open onClose={onClose} selectionMode="multiple" onApply={onApply} />);
      await list().findByRole('gridcell', { name: '밀가루' }, { timeout: 4000 });
      expect(dialog().getByText('선택 0건')).toBeInTheDocument();
    });
  });
});
