/** 미지정 위치(`location_code=''`)의 화면 표시 이름. 서버 시스템 행의 이름과 같다. */
export const UNASSIGNED_LOCATION_NAME = '미지정';

/**
 * 위치 선택 도움창 목록 행(`GET /api/v1/co/master/locations/picker`). 해당 창고의 사용 중 Location만 오며 미지정 행은 없다.
 * 서버가 기본 위치 → 그 밖에 지정된 위치 → 지정되지 않은 위치 순으로 정렬해 준다.
 */
export type LocationPickerOption = {
  locationCode: string;
  locationName: string;
  /** 넘긴 품목에 지정된 위치면 Y. */
  assignedAt: 'Y' | 'N';
  /** 넘긴 품목+창고의 기본 위치면 Y. */
  defaultAt: 'Y' | 'N';
};

export type LocationPickerRow = LocationPickerOption;

export type LocationPickerFilters = {
  warehouseId: number;
  /** 있으면 이 품목에 지정된 위치를 표시하고 위로 올린다. */
  materialId?: number | null;
  keyword: string;
};

/** 품목+창고의 기본 위치(`GET /api/v1/co/master/locations/defaults`). 사용 중 Location만 온다. */
export type LocationDefault = {
  warehouseId: number;
  materialId: number;
  locationCode: string;
  locationName: string;
};

export type LocationDefaultsResult = {
  /** 테넌트 정책 WAREHOUSE_MANAGE_LOCATION(WMS 사용). false면 Location을 쓰지 않는다. */
  wmsEnabled: boolean;
  defaults: LocationDefault[];
};

export type LocationSelectDialogProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** 위치를 고를 창고. 없으면 조회하지 않고 창고를 먼저 고르라고 안내한다. */
  warehouseId: number | null;
  warehouseName: string;
  /** 있으면 이 품목에 지정된 위치(기본·지정)를 위에 보여 준다. */
  materialId?: number | null;
  /** 품목코드·품목명 표시(읽기 전용). */
  materialLabel?: string;
  /** 현재 위치 코드. 미지정이면 빈 문자열. 이 행을 선택한 상태로 연다. */
  value?: string;
  /** [선택]·행 더블클릭·Enter로 고르면 호출되고 도움창은 닫힌다. */
  onChange: (option: LocationPickerOption) => void;
  /** [미지정]을 누르면 호출되고 도움창은 닫힌다. */
  onClear: () => void;
};
