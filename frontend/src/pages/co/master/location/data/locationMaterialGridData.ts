import type { F1GridChanges, F1GridColumn } from '../../../../../shared/components/f1-grid';
import type { MaterialPickerOption } from '../../../../../shared/components/material-picker';
import type {
  LocationMaterialRow,
  LocationMaterialSavePayload,
  LocationRow,
} from '../types/location.types';

export function isNewLocationMaterial(row: Pick<LocationMaterialRow, 'locationMaterialId'>): boolean {
  return typeof row.locationMaterialId === 'string';
}

/** 품목 선택 도움창에서 고른 품목 → 신규 지정 행(기본 위치 아님). */
export function materialOptionToRow(option: MaterialPickerOption): LocationMaterialRow {
  return {
    locationMaterialId: `new-location-material-${option.materialId}-${Math.random().toString(16).slice(2)}`,
    materialId: option.materialId,
    materialCode: option.materialCode,
    materialName: option.materialName,
    materialSpec: option.materialSpec,
    unit: option.unit,
    defaultAt: 'N',
    otherLocations: '',
  };
}

/** 이미 지정된 품목(삭제 표시 행 제외)은 다시 추가하지 않는다. */
export function pickNewMaterials(
  options: MaterialPickerOption[],
  currentRows: LocationMaterialRow[],
  deletedIds: ReadonlySet<string> = new Set(),
): { added: LocationMaterialRow[]; skipped: number } {
  const existing = new Set(
    currentRows.filter((row) => !deletedIds.has(String(row.locationMaterialId))).map((row) => row.materialId),
  );
  const added: LocationMaterialRow[] = [];
  let skipped = 0;
  options.forEach((option) => {
    if (existing.has(option.materialId)) {
      skipped += 1;
      return;
    }
    existing.add(option.materialId);
    added.push(materialOptionToRow(option));
  });
  return { added, skipped };
}

/**
 * Location에 품목을 지정·추가할 수 있는지. 미지정 행·미사용 Location·저장 전 신규 Location에는 지정할 수 없다.
 * 이유 문구를 돌려주며, 지정할 수 있으면 빈 문자열이다.
 */
export function materialAssignBlockReason(location: LocationRow | null): string {
  if (!location) return 'Location을 선택하면 지정 품목을 볼 수 있습니다.';
  if (location.systemAt === 'Y') return '미지정 Location에는 품목을 지정할 수 없습니다.';
  if (typeof location.locationId === 'string') return 'Location을 저장한 뒤 품목을 지정할 수 있습니다.';
  if (location.useAt === 'N') return '미사용 Location에는 품목을 지정할 수 없습니다.';
  return '';
}

export function createLocationMaterialColumns(canEdit: boolean): F1GridColumn<LocationMaterialRow>[] {
  return [
    {
      field: 'locationMaterialId',
      headerName: 'No',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      search: { hidden: true },
      form: { hidden: true },
    },
    { field: 'materialCode', headerName: '품목코드', width: 110, align: 'center', editable: false, search: { hidden: true } },
    { field: 'materialName', headerName: '품목명', width: 180, editable: false, search: { hidden: true } },
    { field: 'materialSpec', headerName: '규격', width: 120, editable: false, search: { hidden: true } },
    { field: 'unit', headerName: '단위', width: 64, align: 'center', editable: false, search: { hidden: true } },
    {
      field: 'defaultAt',
      headerName: '기본위치',
      type: 'checkbox',
      width: 90,
      align: 'center',
      editable: canEdit,
      onValueChange: (_row, checked) => ({ defaultAt: checked ? 'Y' : 'N' }),
      search: { hidden: true },
    },
    { field: 'otherLocations', headerName: '다른 지정 위치', width: 180, editable: false, search: { hidden: true } },
  ];
}

function savedId(row: LocationMaterialRow): number {
  const id = Number(row.locationMaterialId);
  if (isNewLocationMaterial(row) || !Number.isSafeInteger(id) || id <= 0) throw new Error('저장할 지정 품목을 확인할 수 없습니다.');
  return id;
}

export function buildLocationMaterialSavePayload(changes: F1GridChanges<LocationMaterialRow>): LocationMaterialSavePayload {
  const deletedIds = new Set(changes.deletedRows.map((row) => String(row.locationMaterialId)));
  return {
    created: changes.insertedRows
      .filter((row) => !deletedIds.has(String(row.locationMaterialId)))
      .map((row) => ({ materialId: row.materialId, defaultAt: row.defaultAt === 'Y' ? 'Y' : 'N' })),
    updated: changes.updatedRows
      .filter((row) => !isNewLocationMaterial(row) && !deletedIds.has(String(row.locationMaterialId)))
      .map((row) => ({ locationMaterialId: savedId(row), defaultAt: row.defaultAt === 'Y' ? 'Y' : 'N' })),
    deleted: changes.deletedRows.filter((row) => !isNewLocationMaterial(row)).map(savedId),
  };
}

export function hasGridChanges<T extends object>(changes: F1GridChanges<T>): boolean {
  return changes.insertedRows.length > 0 || changes.updatedRows.length > 0 || changes.deletedRows.length > 0;
}
