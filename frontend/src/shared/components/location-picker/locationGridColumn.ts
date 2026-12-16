import type { F1GridColumn } from '@f1soft/f1-grid';
import { findDefaultLocation, formatLocationLabel } from './locationPicker.service';
import type { LocationDefault } from './locationPicker.types';

/** Location 칸을 쓰는 업무 그리드 행(가입고·입고 등)이 가져야 하는 값. */
export type LocationGridRowFields = {
  warehouseId: string;
  materialId: number | null;
  locationCode: string;
  locationName: string;
};

/** 행의 위치가 (행 창고, 품목)의 기본 위치와 다른지. */
export function differsFromDefaultLocation(row: LocationGridRowFields, defaults: LocationDefault[]): boolean {
  return findDefaultLocation(defaults, row.warehouseId, row.materialId).locationCode !== row.locationCode;
}

/**
 * 창고 칸 변경 패치. WMS를 쓰고 창고가 실제로 바뀌면 새 창고 기준 기본 위치(없으면 미지정)로 다시 채운다.
 * 사양서 20261204_014 8.2 "행의 창고를 바꾸면 새 창고 기준 기본 위치로 다시 채운다".
 */
export function warehouseChangePatch(
  row: LocationGridRowFields,
  value: unknown,
  wmsEnabled: boolean,
  defaults: LocationDefault[],
): { warehouseId: string; locationCode?: string; locationName?: string } {
  const warehouseId = String(value ?? '');
  if (!wmsEnabled || warehouseId === row.warehouseId) return { warehouseId };
  return { warehouseId, ...findDefaultLocation(defaults, warehouseId, row.materialId) };
}

type LocationColumnOptions<T extends LocationGridRowFields> = {
  /** 위치 선택 도움창을 열 수 있는 행인지. */
  editable: boolean | ((row: T) => boolean);
  /** 품목+창고별 기본 위치. 기본과 다른 값은 굵게 표시한다. */
  defaults: LocationDefault[];
  /** 이름만 보여 줄 행(저장된 조회 화면·잠긴 행). 그 외에는 "코드 이름", 미지정이면 "미지정". */
  nameOnly?: (row: T) => boolean;
  onOpenLocationPicker?: (row: T, applyPatch: (patch: Partial<T>) => void) => void;
};

/**
 * 업무 그리드의 Location 칸. 직접 입력할 수 없고 표시만 하며, 편집할 수 있는 행에서 셀 더블클릭·Enter 후
 * [코드 선택](F1Grid `type: 'code'`)으로 위치 선택 도움창을 연다(구매자재 화면의 셀 도움창과 같은 방식).
 */
export function createLocationGridColumn<T extends LocationGridRowFields>({
  editable,
  defaults,
  nameOnly = () => false,
  onOpenLocationPicker,
}: LocationColumnOptions<T>): F1GridColumn<T> {
  const canOpen = (row: T) => (typeof editable === 'function' ? editable(row) : editable);
  return {
    field: 'locationCode' as keyof T,
    headerName: 'Location',
    type: 'code',
    width: 160,
    editable,
    getValue: (row) => formatLocationLabel(row.locationCode, row.locationName, nameOnly(row)),
    // 기본 위치에서 바꾼 값은 굵게 표시해 구분한다.
    getCellStyle: ({ row }) => (differsFromDefaultLocation(row, defaults) ? { fontWeight: 700 } : undefined),
    // 직접 입력·붙여넣기는 받지 않는다. 위치는 위치 선택 도움창으로만 바꾼다.
    onValueChange: () => {
      throw new Error('Location은 위치 선택 도움창에서 선택해 주세요.');
    },
    onOpenCodePicker: (row, applyPatch) => {
      if (canOpen(row)) onOpenLocationPicker?.(row, applyPatch);
      return undefined;
    },
  };
}

/** Location 칸을 창고 칸 바로 뒤에 넣는다. WMS를 쓰지 않으면 칸을 넣지 않는다. */
export function insertLocationColumn<T extends LocationGridRowFields>(
  columns: F1GridColumn<T>[],
  wmsEnabled: boolean,
  locationColumn: () => F1GridColumn<T>,
): F1GridColumn<T>[] {
  if (!wmsEnabled) return columns;
  const warehouseIndex = columns.findIndex((column) => column.field === 'warehouseId');
  const next = [...columns];
  next.splice(warehouseIndex + 1, 0, locationColumn());
  return next;
}
