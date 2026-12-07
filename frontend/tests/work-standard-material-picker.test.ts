import { describe, expect, it, vi } from 'vitest';
import { searchWorkStandardMaterials } from '../src/pages/co/work-standard/services/workStandard.service';

const fetchMaterials = vi.hoisted(() => vi.fn());
vi.mock('../src/pages/co/master/materials/services/materialManagement.service', () => ({ fetchMaterials }));

describe('searchWorkStandardMaterials account labels', () => {
  it('shows the 품목계정 in Korean and keeps unknown codes as they are', async () => {
    fetchMaterials.mockResolvedValue([
      { materialId: 1, materialCode: '000001', materialName: 'A', materialSpec: '규격', unit: 'KG', materialTypeCode: 'PRODUCT' },
      { materialId: 2, materialCode: '000002', materialName: 'B', materialTypeCode: 'SUPPLY' },
      { materialId: 3, materialCode: '000003', materialName: 'C', materialTypeCode: 'ETC' },
    ]);
    const options = await searchWorkStandardMaterials('');
    expect(options[0]!.details).toContainEqual({ label: '품목계정', value: '제품' });
    expect(options[1]!.details).toContainEqual({ label: '품목계정', value: '소모품' });
    expect(options[2]!.details).toContainEqual({ label: '품목계정', value: 'ETC' });
  });
});
