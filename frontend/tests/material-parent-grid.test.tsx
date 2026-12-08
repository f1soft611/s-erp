import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMaterialColumns, createMaterialRow, MATERIAL_GRID_LEAD_FIELDS, PARENT_BADGE_LABEL } from '../src/pages/co/master/materials/data/materialGridData';
import {
  buildChildMaterialDraft,
  CHILD_DEFAULT_MATERIAL_TYPE,
  canAddChildMaterial,
  isParentMaterialType,
} from '../src/pages/co/master/materials/data/materialHierarchy';
import type { MaterialRow } from '../src/pages/co/master/materials/types/materialManagement.types';
import { buildGridFormSections } from '../src/shared/components/f1-grid/form/GridFormModel';
import { toPageSearchFields } from '../src/shared/components/page-search/searchFields';

const options = [
  { groupCode: 'ITEM_TYPE', itemCode: 'SEMI', itemName: '반제품' },
  { groupCode: 'ITEM_TYPE', itemCode: 'PRODUCT', itemName: '제품' },
];

function saved(overrides: Partial<MaterialRow>): MaterialRow {
  return { ...createMaterialRow(), materialId: 7, materialCode: '000007', materialName: '반제품 A', useAt: 'Y', ...overrides };
}

describe('material grid column order', () => {
  it('puts the requested columns first, in order, after the row number', () => {
    const columns = createMaterialColumns(true, options);
    const visible = columns.filter((column) => column.hidden !== true).map((column) => String(column.field));

    expect(visible[0]).toBe('materialId');
    expect(visible.slice(1, 1 + MATERIAL_GRID_LEAD_FIELDS.length)).toEqual([...MATERIAL_GRID_LEAD_FIELDS]);
    expect(MATERIAL_GRID_LEAD_FIELDS).toEqual([
      'materialTypeCode', 'materialCode', 'materialName', 'materialSpec', 'unit', 'materialDivisionCode', 'materialKind',
      'storeMethod', 'expiryedCount', 'expiryedStatus', 'itemClsId', 'safeInvoice',
    ]);
  });

  it('keeps the requested labels on those columns', () => {
    const columns = createMaterialColumns(true, options);
    const header = (field: string) => columns.find((column) => column.field === field)?.headerName;
    expect([
      header('materialTypeCode'), header('materialCode'), header('materialName'), header('materialSpec'), header('unit'),
      header('materialKind'), header('storeMethod'), header('expiryedCount'), header('expiryedStatus'),
      header('itemClsId'), header('safeInvoice'),
    ]).toEqual([
      '품목계정', '품목코드', '품목명', '품목규격', '단위', '품목유형', '보관방법', '소비기한 숫자', '소비기한기준', '품목분류', '안전재고수량',
    ]);
  });

  it('does not move other columns before the requested ones', () => {
    const fields = createMaterialColumns(true, options).map((column) => String(column.field));
    const lastLead = fields.indexOf('safeInvoice');
    ['useAt', 'materialSpec2', 'materialQuality', 'warehouseCode', 'location', 'customerCode', 'parentMaterialName']
      .forEach((field) => expect(fields.indexOf(field)).toBeGreaterThan(lastLead));
  });
});

describe('parent item badge', () => {
  const nameColumn = () => createMaterialColumns(true, options).find((column) => column.field === 'materialName')!;
  const renderName = (row: MaterialRow) => render(<>{nameColumn().renderCell?.({
    row, value: row.materialName, highlightKeyword: '',
  } as never)}</>);

  it('shows the badge to the right of the item name only for parent items', () => {
    renderName(saved({ parentAt: 'Y' }));
    expect(screen.getByText('반제품 A')).toBeInTheDocument();
    expect(screen.getByText(PARENT_BADGE_LABEL)).toBeInTheDocument();
  });

  it('does not show the badge for ordinary and child items', () => {
    renderName(saved({ parentAt: 'N' }));
    expect(screen.queryByText(PARENT_BADGE_LABEL)).not.toBeInTheDocument();
  });

  it('does not show the badge when the flag is missing', () => {
    renderName(saved({}));
    expect(screen.queryByText(PARENT_BADGE_LABEL)).not.toBeInTheDocument();
  });

  it('uses the requested wording', () => {
    expect(PARENT_BADGE_LABEL).toBe('품군');
  });
});

describe('image icon badge', () => {
  const renderName = (row: MaterialRow, counts?: Record<number, number>) => {
    const column = createMaterialColumns(true, options, [], undefined, false, undefined, undefined, counts)
      .find((candidate) => candidate.field === 'materialName')!;
    return render(<>{column.renderCell?.({ row, value: row.materialName, highlightKeyword: '' } as never)}</>);
  };

  it('shows an image icon to the right of the name for items that have images', () => {
    renderName(saved({ imageCount: 2 }));
    expect(screen.getByRole('img', { name: '이미지 2장' })).toBeInTheDocument();
  });

  it('shows it after the parent badge', () => {
    renderName(saved({ parentAt: 'Y', imageCount: 1 }));
    const parent = screen.getByText(PARENT_BADGE_LABEL);
    const icon = screen.getByRole('img', { name: '이미지 1장' });
    expect(parent.compareDocumentPosition(icon) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('hides it for items without images', () => {
    renderName(saved({ imageCount: 0 }));
    renderName(saved({}));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('prefers the live count over the loaded one', () => {
    const { unmount } = renderName(saved({ materialId: 7, imageCount: 0 }), { 7: 3 });
    expect(screen.getByRole('img', { name: '이미지 3장' })).toBeInTheDocument();
    unmount();
    renderName(saved({ materialId: 7, imageCount: 2 }), { 7: 0 });
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('material form and search order', () => {
  it('orders the basic information as account, name, use flag', () => {
    const sections = buildGridFormSections(createMaterialColumns(true, options), createMaterialRow());
    const basic = sections.find((section) => section.group === '기본정보')?.fields.map((field) => String(field.field));
    expect(basic).toEqual(['materialTypeCode', 'materialName', 'useAt']);
  });

  it('shows only account, type and use flag as search conditions', () => {
    const fields = toPageSearchFields(createMaterialColumns(true, options));
    const visible = fields.map((field) => String(field.field));
    expect(visible).toEqual(['materialTypeCode', 'materialKind', 'useAt']);
  });
});

describe('parent items are semi-finished goods only', () => {
  it('accepts only the semi-finished account as a parent', () => {
    expect(isParentMaterialType('SEMI')).toBe(true);
    ['PRODUCT', 'GOODS', 'RAW', 'SUB', 'SUPPLY', '', undefined, null].forEach((type) => {
      expect(isParentMaterialType(type)).toBe(false);
    });
  });

  it('offers add-child only for saved, used, top-level semi-finished items tagged as a group', () => {
    expect(canAddChildMaterial(saved({ materialTypeCode: 'SEMI', materialDivisionCode: 'GROUP' }))).toBe(true);
    // 품목계정=반제품이어도 품목구분이 품군이 아니면(기타이거나 비어 있으면) 하위 추가는 안 된다.
    expect(canAddChildMaterial(saved({ materialTypeCode: 'SEMI', materialDivisionCode: 'ETC' }))).toBe(false);
    expect(canAddChildMaterial(saved({ materialTypeCode: 'SEMI' }))).toBe(false);
    expect(canAddChildMaterial(saved({ materialTypeCode: 'PRODUCT', materialDivisionCode: 'GROUP' }))).toBe(false);
    expect(canAddChildMaterial(saved({ materialTypeCode: 'GOODS', materialDivisionCode: 'GROUP' }))).toBe(false);
    expect(canAddChildMaterial(saved({ materialTypeCode: 'SEMI', materialDivisionCode: 'GROUP', useAt: 'N' }))).toBe(false);
    expect(canAddChildMaterial(saved({ materialTypeCode: 'SEMI', materialDivisionCode: 'GROUP', parentMaterialId: 3 }))).toBe(false);
    expect(canAddChildMaterial({ ...saved({ materialTypeCode: 'SEMI', materialDivisionCode: 'GROUP' }), materialId: 'new-1' })).toBe(false);
    expect(canAddChildMaterial(null)).toBe(false);
  });

  it('fills the child account with the product as the default', () => {
    const draft = buildChildMaterialDraft(saved({ materialTypeCode: 'SEMI', materialDivisionCode: 'GROUP', materialSpec: '100g' }));
    expect(CHILD_DEFAULT_MATERIAL_TYPE).toBe('PRODUCT');
    expect(draft.materialTypeCode).toBe('PRODUCT');
    expect(draft.parentMaterialId).toBe(7);
    // 코드·규격·품목구분은 계속 비운다(품목구분은 제품에서 다시 선택해야 한다).
    expect(draft.materialCode).toBe('');
    expect(draft.materialSpec).toBe('');
    expect(draft.materialDivisionCode).toBe('');
  });

  it('lets the user change the child account to goods', () => {
    const columns = createMaterialColumns(true, options);
    const account = columns.find((column) => column.field === 'materialTypeCode');
    expect(account?.editable).toBe(true);
    const child = { ...saved({}), ...buildChildMaterialDraft(saved({ materialTypeCode: 'SEMI', materialDivisionCode: 'GROUP' })), materialId: 'new-2' } as MaterialRow;
    const changed = { ...child, materialTypeCode: 'GOODS' };
    expect(changed.materialTypeCode).toBe('GOODS');
  });
});
