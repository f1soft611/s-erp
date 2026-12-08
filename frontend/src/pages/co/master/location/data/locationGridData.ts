import type { F1GridChanges, F1GridColumn } from '../../../../../shared/components/f1-grid';
import { UNASSIGNED_LOCATION_NAME } from '../../../../../shared/components/location-picker';
import type {
  LocationCreateItem,
  LocationRow,
  LocationSavePayload,
  LocationSaveResult,
} from '../types/location.types';

const CODE_MAX = 50;
const NAME_MAX = 100;
const REMARK_MAX = 500;

export const SYSTEM_LOCATION_CHANGE_MESSAGE = '미지정 Location은 변경하거나 삭제할 수 없습니다.';

/** 저장하지 않은 신규 행인지(ID가 서버 ID가 아니라 임시 문자열). */
export function isNewLocation(row: Pick<LocationRow, 'locationId'>): boolean {
  return typeof row.locationId === 'string';
}

export function isSystemLocation(row: Pick<LocationRow, 'systemAt'>): boolean {
  return row.systemAt === 'Y';
}

export function createLocationRow(warehouseId: number): LocationRow {
  return {
    locationId: `new-location-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    warehouseId,
    locationCode: '',
    locationName: '',
    systemAt: 'N',
    useAt: 'Y',
    sortOrder: 0,
    remark: '',
    materialCount: 0,
    stockQty: 0,
    updatedAt: '',
  };
}

function validateCode(row: LocationRow): string | true {
  if (isSystemLocation(row) || !isNewLocation(row)) return true;
  const code = row.locationCode.trim();
  if (!code) return 'Location코드를 입력해 주세요.';
  return code.length <= CODE_MAX ? true : `Location코드는 ${CODE_MAX}자 이내로 입력해 주세요.`;
}

function validateName(row: LocationRow): string | true {
  if (isSystemLocation(row)) return true;
  const name = row.locationName.trim();
  if (!name) return 'Location명을 입력해 주세요.';
  return name.length <= NAME_MAX ? true : `Location명은 ${NAME_MAX}자 이내로 입력해 주세요.`;
}

/**
 * Location 그리드 컬럼. 미지정 시스템 행은 모든 칸이 읽기 전용이고 코드 칸에 "미지정"을 표시한다.
 * 코드는 신규 행에서만 입력할 수 있다(서버도 코드 변경을 거부한다).
 */
export function createLocationColumns(canEdit: boolean): F1GridColumn<LocationRow>[] {
  const editableRow = (row: LocationRow) => canEdit && !isSystemLocation(row);
  // 미사용 Location은 흐리게 보여 사용 중인 Location과 구분한다.
  const dimUnused: F1GridColumn<LocationRow>['getCellStyle'] = ({ row }) =>
    (row.useAt === 'N' ? { opacity: 0.5 } : undefined);
  return [
    {
      field: 'locationId',
      headerName: 'No',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      search: { hidden: true },
      form: { hidden: true },
    },
    {
      field: 'locationCode',
      headerName: 'Location코드',
      width: 130,
      pinned: 'left',
      requiredMark: true,
      highlightSearch: true,
      editable: (row) => canEdit && isNewLocation(row) && !isSystemLocation(row),
      getValue: (row) => (isSystemLocation(row) ? UNASSIGNED_LOCATION_NAME : row.locationCode),
      getCellStyle: dimUnused,
      validate: (_value, row) => validateCode(row),
      form: { group: '기본정보', order: 1, helperText: '저장한 뒤에는 코드를 바꿀 수 없습니다.' },
      search: { hidden: true },
    },
    {
      field: 'locationName',
      headerName: 'Location명',
      width: 200,
      requiredMark: true,
      highlightSearch: true,
      editable: editableRow,
      getCellStyle: dimUnused,
      validate: (_value, row) => validateName(row),
      form: { group: '기본정보', order: 2 },
      search: { hidden: true },
    },
    {
      field: 'useAt',
      headerName: '사용여부',
      type: 'checkbox',
      width: 90,
      align: 'center',
      editable: editableRow,
      onValueChange: (_row, checked) => ({ useAt: checked ? 'Y' : 'N' }),
      form: { group: '기본정보', order: 3 },
      search: { hidden: true },
    },
    {
      field: 'sortOrder',
      headerName: '정렬순서',
      type: 'number',
      width: 90,
      align: 'right',
      min: 0,
      editable: editableRow,
      validate: (value, row) => {
        if (isSystemLocation(row)) return true;
        const number = Number(value);
        return Number.isInteger(number) && number >= 0 ? true : '정렬순서는 0 이상의 정수로 입력해 주세요.';
      },
      form: { group: '기본정보', order: 4 },
      search: { hidden: true },
    },
    {
      field: 'materialCount',
      headerName: '지정 품목 수',
      type: 'number',
      width: 100,
      align: 'right',
      editable: false,
      form: { hidden: true },
      search: { hidden: true },
    },
    {
      field: 'stockQty',
      headerName: '현재고',
      type: 'number',
      width: 110,
      align: 'right',
      editable: false,
      form: { hidden: true },
      search: { hidden: true },
    },
    {
      field: 'remark',
      headerName: '비고',
      width: 220,
      editable: editableRow,
      validate: (value) => (String(value ?? '').trim().length <= REMARK_MAX ? true : `비고는 ${REMARK_MAX}자 이내로 입력해 주세요.`),
      form: { group: '기타', order: 1, span: 2 },
      search: { hidden: true },
    },
    {
      field: 'updatedAt',
      headerName: '수정일시',
      hidden: true,
      editable: false,
      form: { hidden: true },
      search: { hidden: true },
    },
  ];
}

function toItem(row: LocationRow): LocationCreateItem {
  const sortOrder = Number(row.sortOrder);
  return {
    locationCode: row.locationCode.trim(),
    locationName: row.locationName.trim(),
    useAt: row.useAt === 'N' ? 'N' : 'Y',
    sortOrder: Number.isInteger(sortOrder) && sortOrder >= 0 ? sortOrder : 0,
    remark: row.remark.trim(),
  };
}

function savedId(row: LocationRow): number {
  const id = Number(row.locationId);
  if (isNewLocation(row) || !Number.isSafeInteger(id) || id <= 0) throw new Error('저장할 Location을 확인할 수 없습니다.');
  return id;
}

/**
 * 그리드 변경을 일괄 저장 요청으로 바꾼다. 미지정 행의 수정·삭제와 같은 창고 안의 코드 중복은 저장 전에 막는다.
 * `allRows`는 그리드의 현재 행(삭제 표시 행 포함 가능)이며 코드 중복 확인에 쓴다.
 */
export function buildLocationSavePayload(
  warehouseId: number,
  changes: F1GridChanges<LocationRow>,
  allRows: LocationRow[],
): LocationSavePayload {
  const deletedIds = new Set(changes.deletedRows.map((row) => String(row.locationId)));
  if ([...changes.updatedRows, ...changes.deletedRows].some(isSystemLocation)) {
    throw new Error(SYSTEM_LOCATION_CHANGE_MESSAGE);
  }
  const created = changes.insertedRows
    .filter((row) => !deletedIds.has(String(row.locationId)))
    .map(toItem);
  const seen = new Map<string, number>();
  allRows
    .filter((row) => !deletedIds.has(String(row.locationId)) && !isSystemLocation(row))
    .forEach((row) => {
      const code = row.locationCode.trim();
      if (code) seen.set(code, (seen.get(code) ?? 0) + 1);
    });
  const duplicate = created.find((item) => (seen.get(item.locationCode) ?? 0) > 1);
  if (duplicate) throw new Error(`같은 창고에 이미 있는 Location코드입니다: ${duplicate.locationCode}`);
  return {
    warehouseId,
    created,
    updated: changes.updatedRows
      .filter((row) => !isNewLocation(row) && !deletedIds.has(String(row.locationId)))
      .map((row) => ({ ...toItem(row), locationId: savedId(row) })),
    deleted: changes.deletedRows.filter((row) => !isNewLocation(row)).map(savedId),
  };
}

/**
 * 저장 성공 안내. 삭제 요청이 있으면 실제 삭제 건수와 사용 이력이 있어 미사용으로 바뀐 건수를 알려 준다.
 * `base`는 함께 저장한 대상에 맞춘 앞 문장이다(예: 지정 품목도 저장하면 "Location과 지정 품목을 저장했습니다.").
 */
export function locationSaveMessage(
  result: LocationSaveResult,
  deleteRequested: number,
  base = 'Location을 저장했습니다.',
): string {
  if (deleteRequested === 0 && result.deletedCount === 0 && result.disabledCount === 0) return base;
  return result.disabledCount > 0
    ? `${base} ${result.deletedCount}건 삭제, ${result.disabledCount}건은 사용 이력이 있어 미사용으로 변경했습니다.`
    : `${base} ${result.deletedCount}건 삭제했습니다.`;
}
