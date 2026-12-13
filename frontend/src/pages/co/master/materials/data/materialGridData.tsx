import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import { Badge, Box, Chip } from '@mui/material';
import { F1GridHighlightText, type F1GridColumn } from '../../../../../shared/components/f1-grid';
import { decimalColumnOptions, getDecimalColumnContract } from '../../../../../shared/services/decimalColumnContract';
import {
  emptyMaterialPayload,
  expiryStatuses,
  materialTextFields,
  type ExpiryStatus,
  type MaterialOption,
  type MaterialRow,
} from '../types/materialManagement.types';
import { contextOnlyHint, PARENT_ITEM_LABEL } from './materialHierarchy';
import {
  PACKAGING_QTY_LABEL,
  PACKAGING_UNIT_WEIGHT_LABEL,
  PACKAGING_WEIGHT_LABEL,
  isPackagingEditable,
  packagingPatch,
  type PackagingRules,
} from './materialPackaging';

/** 그리드에서 품목명 오른쪽에 붙는 품군(상위 품목) 뱃지 문구. */
export const PARENT_BADGE_LABEL = '품군';

/** 그리드 컬럼의 앞쪽 고정 순서(No 다음). 나머지 컬럼은 이 뒤에 기존 상대 순서로 둔다. */
export const MATERIAL_GRID_LEAD_FIELDS = [
  'materialTypeCode', 'materialCode', 'materialName', 'materialSpec', 'unit', 'materialDivisionCode', 'materialKind',
  'storeMethod', 'expiryedCount', 'expiryedStatus', 'itemClsId', 'safeInvoice',
] as const;

/** 고정 폭을 쓰는 컬럼(자릿수가 정해져 있어 넓을 필요가 없다). */
const NARROW_COLUMN_WIDTHS: Record<string, number> = {
  materialTypeCode: 90, materialCode: 90, unit: 70,
};

/** 조회조건에 보이는 항목과 순서. 나머지 컬럼의 조회조건은 숨긴다. */
const SEARCH_ORDER: Record<string, number> = { materialTypeCode: 1, materialKind: 2, useAt: 3 };

const useAtOptions = [
  { value: 'Y', label: '사용' },
  { value: 'N', label: '미사용' },
];

/** 행 폼에서 항목이 놓이는 순서(같은 그룹 안). 3칸 격자에서 한 줄에 3개씩 차례로 놓인다. */
const FORM_ORDER: Record<string, number> = {
  materialTypeCode: 1, materialName: 2, useAt: 3, parentMaterialName: 4,
  materialSpec: 10, materialSpec2: 11, materialDivisionCode: 12,
  unit: 13, materialWeight: 14, plateQty: 15,
  pkgQty: 16, boxTypeCode: 17, legacyInnerQty: 18,
  materialQuality: 90, pkgWeight: 91,
  materialKind: 19, itemClsId: 20,
  warehouseCode: 21, location: 22, safeInvoice: 23, storeMethod: 24, customerCode: 25,
  expiryedStatus: 30, expiryedCount: 31, kfdaReportNo: 32, itemBarcode: 33, materialNo: 34, etc: 100,
};

const expiryUnitLabels: Record<ExpiryStatus, string> = {
  NONE: '',
  DAY: '일',
  MONTH: '개월',
  YEAR: '년',
};

export function createMaterialRow(): MaterialRow {
  return {
    ...emptyMaterialPayload(),
    materialId: `new-material-${crypto.randomUUID()}`,
  };
}

export function createMaterialColumns(
  canEdit: boolean | ((row: MaterialRow) => boolean),
  options: MaterialOption[] = [],
  rows: MaterialRow[] = [],
  onOpenClassification?: F1GridColumn<MaterialRow>['onOpenCodePicker'],
  /** 목록(평면) 보기: 트리가 없으므로 상위 품목 컬럼을 목록에도 보인다. */
  listView = false,
  onOpenCustomer?: F1GridColumn<MaterialRow>['onOpenCodePicker'],
  /** 시스템 소수점 정책에서 얻은 단위중량·PKG 규칙. 모르면(불러오기 전) PKG 값을 계산하지 않는다. */
  packagingRules?: PackagingRules,
  /** 이미지를 방금 추가·삭제한 품목의 장수(목록 응답의 `imageCount`보다 우선한다). */
  imageCounts: Readonly<Record<number, number>> = {},
): F1GridColumn<MaterialRow>[] {
  const columns: F1GridColumn<MaterialRow>[] = [
    {
      field: 'materialId',
      headerName: 'No',
      type: 'rownumber',
      width: 56,
      align: 'center',
      pinned: 'left',
      form: { hidden: true },
      search: { hidden: true },
    },
  ];
  materialTextFields.forEach((definition, index) => {
    if (definition.field === 'matCataType') return;
    if (definition.field === 'customerCode') {
      // 제조사는 거래처 도움창으로만 고른다(저장 값은 거래처 코드, 화면에는 코드와 거래처명).
      columns.push({
        field: 'customerCode',
        headerName: definition.label,
        type: 'code',
        width: 200,
        hidden: true,
        editable: canEdit,
        getValue: (row) => (row.customerCode ? `${row.customerCode} ${row.customerName ?? ''}`.trim() : ''),
        onOpenCodePicker: onOpenCustomer,
        onValueChange: () => { throw new Error('코드 선택으로 제조사를 선택해 주세요.'); },
        form: { hidden: false, group: definition.group, order: FORM_ORDER.customerCode },
        search: { hidden: true },
      });
      return;
    }
    const codeGroup =
      'codeGroup' in definition ? definition.codeGroup : undefined;
    const fieldOptions = codeGroup
      ? options
          .filter((item) => item.groupCode === codeGroup)
          .map((item) => ({ value: item.itemCode, label: item.itemName }))
      : [];
    if (codeGroup) {
      const knownValues = new Set(fieldOptions.map((option) => option.value));
      for (const row of rows) {
        const value = row[definition.field];
        if (value && !knownValues.has(value)) {
          fieldOptions.push({ value, label: value });
          knownValues.add(value);
        }
      }
      fieldOptions.unshift({ value: '', label: '선택 안 함' });
    }
    columns.push({
      field: definition.field,
      headerName: definition.label,
      width: definition.field === 'materialName' ? 180 : (NARROW_COLUMN_WIDTHS[definition.field] ?? 125),
      hidden: !('visible' in definition && definition.visible),
      editable: definition.field === 'materialCode' ? false : canEdit,
      ...(['materialTypeCode', 'materialCode', 'materialName'].includes(definition.field)
        ? { pinned: 'left' as const }
        : {}),
      align: definition.align ?? 'left',
      required:
        definition.field === 'materialName' ||
        definition.field === 'materialTypeCode',
      type: codeGroup ? 'select' : 'text',
      ...(['materialCode', 'materialName']
        .includes(definition.field)
        ? { highlightSearch: true }
        : {}),
      ...(definition.field === 'materialTypeCode'
        ? {
            // 품목계정을 바꿔서 품목구분이 더 이상 맞지 않게 되면(예: 셋트 → 원재료) 선택값을 비운다.
            // F1Grid의 options는 정적 목록이라 품목계정에 따라 품목구분 보기를 좁히지는 못한다.
            onValueChange: (row: MaterialRow, value: unknown) => {
              const nextType = value == null ? '' : String(value).trim();
              const currentDivision = (row.materialDivisionCode ?? '').trim();
              const allowedDivisions =
                nextType === 'SEMI' ? ['GROUP', 'ETC']
                : nextType === 'PRODUCT' ? ['SPEC', 'SET', 'ETC']
                : [];
              return currentDivision && !allowedDivisions.includes(currentDivision)
                ? { materialTypeCode: value as MaterialRow['materialTypeCode'], materialDivisionCode: '' }
                : { materialTypeCode: value as MaterialRow['materialTypeCode'] };
            },
          }
        : {}),
      ...(definition.field === 'materialDivisionCode'
        ? {
            validate: (value, row) => {
              const type = (row.materialTypeCode ?? '').trim();
              const division = value == null ? '' : String(value).trim();
              if ((type === 'SEMI' || type === 'PRODUCT') && !division) return '품목구분은 필수입니다.';
              if (type === 'SEMI' && division && !['GROUP', 'ETC'].includes(division)) {
                return '반제품의 품목구분은 품군 또는 기타만 가능합니다.';
              }
              if (type === 'PRODUCT' && division && !['SPEC', 'SET', 'ETC'].includes(division)) {
                return '제품의 품목구분은 품규·셋트·기타만 가능합니다.';
              }
              return true;
            },
          }
        : {}),
      ...(definition.field === 'materialName'
        ? {
            renderCell: (context) => (
              <>
                <F1GridHighlightText text={String(context.value ?? '')} keyword={context.highlightKeyword} />
                {context.row.parentAt === 'Y' ? (
                  <Chip label={PARENT_BADGE_LABEL} size="small" color="primary" variant="outlined"
                    sx={{ ml: 0.5, height: 16, fontSize: 10, flexShrink: 0, '& .MuiChip-label': { px: 0.5 } }} />
                ) : null}
                {(imageCounts[Number(context.row.materialId)] ?? context.row.imageCount ?? 0) > 0 ? (
                  <Box component="span" role="img" title="등록된 이미지가 있습니다."
                    aria-label={`이미지 ${imageCounts[Number(context.row.materialId)] ?? context.row.imageCount}장`}
                    sx={{ ml: 0.5, height: 16, flexShrink: 0, display: 'inline-flex', alignItems: 'center', color: 'primary.main' }}>
                    <ImageOutlinedIcon sx={{ fontSize: 21 }} />
                  </Box>
                ) : null}
              </>
            ),
          }
        : {}),
      ...(definition.field === 'materialDivisionCode'
        ? {
            renderCell: (context) => {
              const divisionValue = String(context.value ?? '').trim();
              const label = divisionValue
                ? (fieldOptions.find((option) => option.value === divisionValue)?.label ?? '')
                : '';
              const count =
                context.row.materialDivisionCode === 'GROUP' ? context.row.childCount
                : context.row.materialDivisionCode === 'SET' ? context.row.setComponentCount
                : 0;
              if (!count) return <>{label}</>;
              return (
                <Badge badgeContent={count} color="primary" overlap="rectangular"
                  sx={{ '& .MuiBadge-badge': { position: 'static', transform: 'none', ml: 0.5, minWidth: 14, height: 14, fontSize: 9, px: 0.3 } }}>
                  <span>{label}</span>
                </Badge>
              );
            },
          }
        : {}),
      ...(codeGroup ? { options: fieldOptions } : {}),
      form: definition.field === 'materialCode' || definition.field === 'materialQuality'
        ? { hidden: true }
        : {
            hidden: false,
            group: definition.group,
            order: FORM_ORDER[definition.field] ?? index,
            // 비고는 폼 맨 아래 전체 너비로 둔다.
            ...(definition.field === 'etc' ? { span: 3 as const } : {}),
            // 규격·분류 2행은 두 칸만 쓰므로 3행(품목유형·품목분류)을 새 줄에서 시작한다.
            ...(definition.field === 'materialKind' ? { newRow: true } : {}),
          },
      search: SEARCH_ORDER[definition.field] !== undefined ? { order: SEARCH_ORDER[definition.field] } : { hidden: true },
    });
  });
  columns.splice(4, 0, {
    field: 'itemClsId', headerName: '품목분류', type: 'code', width: 220,
    editable: canEdit, getValue: (row) => row.itemClsPath ?? '',
    onOpenCodePicker: onOpenClassification,
    onValueChange: () => { throw new Error('코드 선택으로 품목분류를 선택해 주세요.'); },
    form: { group: '규격·분류', order: FORM_ORDER.itemClsId, span: 2 }, search: { hidden: true },
  });
  columns.splice(5, 0, {
    field: 'useAt', headerName: '사용여부', type: 'select', width: 100, align: 'center',
    editable: canEdit, options: useAtOptions, required: true,
    form: { group: '기본정보', order: FORM_ORDER.useAt }, search: { order: SEARCH_ORDER.useAt },
  });
  const expiryOptions = options
    .filter((item) => item.groupCode === 'EXPIRY_STATUS' &&
      expiryStatuses.some((status) => status === item.itemCode))
    .map((item) => ({ value: item.itemCode, label: item.itemName }));
  for (const row of rows) {
    if (!expiryOptions.some((option) => option.value === row.expiryedStatus)) {
      expiryOptions.push({ value: row.expiryedStatus, label: row.expiryedStatus });
    }
  }
  const contract = getDecimalColumnContract('co.material');
  const unitLabels = new Map(options.filter((item) => item.groupCode === 'ITEM_UNIT').map((item) => [item.itemCode, item.itemName]));
  const withUnit = (row: MaterialRow, base: string, per: string) => {
    const unit = row.unit ? unitLabels.get(row.unit) ?? row.unit : '';
    return unit ? `${base}(${unit}/${per})` : base;
  };
  const isEditable = (row: MaterialRow) => (typeof canEdit === 'function' ? canEdit(row) : canEdit);
  columns.push(
    {
      field: 'materialWeight',
      headerName: PACKAGING_UNIT_WEIGHT_LABEL,
      ...decimalColumnOptions(contract, 'materialWeight'),
      hidden: true,
      editable: canEdit,
      min: 0,
      onValueChange: (row, value) => packagingPatch(row, 'materialWeight', value, packagingRules),
      form: {
        hidden: false, group: '규격·분류', order: FORM_ORDER.materialWeight,
        label: () => PACKAGING_UNIT_WEIGHT_LABEL,
      },
      search: { hidden: true },
    },
    {
      field: 'pkgWeight',
      headerName: PACKAGING_WEIGHT_LABEL,
      ...decimalColumnOptions(contract, 'pkgWeight'),
      hidden: true,
      editable: (row) => isEditable(row) && isPackagingEditable(row),
      min: 0,
      onValueChange: (row, value) => packagingPatch(row, 'pkgWeight', value, packagingRules),
      form: {
        // 폼에서는 숨기되 계산식(packagingPatch)은 그대로 유지한다.
        hidden: true, group: '규격·분류', order: FORM_ORDER.pkgWeight,
        label: (row) => withUnit(row, PACKAGING_WEIGHT_LABEL, 'BOX'),
        disabled: (row) => !isPackagingEditable(row),
      },
      search: { hidden: true },
    },
    {
      field: 'pkgQty',
      headerName: PACKAGING_QTY_LABEL,
      ...decimalColumnOptions(contract, 'pkgQty'),
      hidden: true,
      // 중량 없이도 박스당수량만 입력할 수 있다(계산은 중량이 있을 때만 일어난다).
      editable: canEdit,
      min: 0,
      onValueChange: (row, value) => packagingPatch(row, 'pkgQty', value, packagingRules),
      form: {
        hidden: false, visible: true, group: '규격·분류', order: FORM_ORDER.pkgQty, newRow: true,
        label: () => `${PACKAGING_QTY_LABEL}(EA/BOX)`,
      },
      search: { hidden: true },
    },
    {
      field: 'plateQty',
      headerName: '판당수량',
      ...decimalColumnOptions(contract, 'plateQty'),
      hidden: true,
      editable: canEdit,
      min: 0,
      form: { hidden: false, group: '규격·분류', order: FORM_ORDER.plateQty },
      search: { hidden: true },
    },
    {
      field: 'legacyInnerQty',
      headerName: '내입수량(구)',
      ...decimalColumnOptions(contract, 'legacyInnerQty'),
      hidden: true,
      editable: canEdit,
      min: 0,
      form: { hidden: false, group: '규격·분류', order: FORM_ORDER.legacyInnerQty },
      search: { hidden: true },
    },
    {
      field: 'safeInvoice',
      headerName: '안전재고수량',
      ...decimalColumnOptions(contract, 'safeInvoice'),
      align: 'right',
      width: 110,
      editable: canEdit,
      form: { group: '재고·위치', order: FORM_ORDER.safeInvoice },
      search: { hidden: true },
    },
    {
      field: 'expiryedStatus',
      headerName: '소비기한기준',
      type: 'select',
      align: 'center',
      width: 130,
      editable: canEdit,
      options: expiryOptions,
      onValueChange: (_row, value) => {
        const status = expiryStatuses.find((candidate) => candidate === value);
        if (!status) {
          throw new Error('소비기한기준은 NONE/DAY/MONTH/YEAR 중 하나여야 합니다.');
        }
        return {
          expiryedStatus: status,
          ...(status === 'NONE' ? { expiryedCount: null } : {}),
        };
      },
      form: { group: '기타·소비기한', order: FORM_ORDER.expiryedStatus },
      search: { hidden: true },
    },
    {
      field: 'expiryedCount',
      headerName: '소비기한 숫자',
      ...decimalColumnOptions(contract, 'expiryedCount'),
      editable: canEdit,
      validate: (value, row) => {
        const count = value == null || value === '' ? null : Number(value);
        if (row.expiryedStatus === 'NONE') {
          return count === null
            ? true
            : '소비기한 기준이 없음이면 숫자를 비워 주세요.';
        }
        if (count === null) return '소비기한 숫자를 입력해 주세요.';
        if (!Number.isSafeInteger(count) || count < 1 || count > 2147483647) {
          return '소비기한 숫자는 1~2147483647의 정수여야 합니다.';
        }
        return true;
      },
      form: {
        hidden: false,
        group: '기타·소비기한',
        order: FORM_ORDER.expiryedCount,
        label: (row) =>
          row.expiryedStatus === 'NONE'
            ? '소비기한 숫자'
            : `소비기한 숫자 (${expiryUnitLabels[row.expiryedStatus]})`,
        disabled: (row) => row.expiryedStatus === 'NONE',
      },
      search: { hidden: true },
    },
    {
      field: 'parentMaterialName',
      headerName: PARENT_ITEM_LABEL,
      hidden: !listView,
      width: 200,
      editable: false,
      getValue: (row) => (row.parentMaterialCode ? `${row.parentMaterialCode} ${row.parentMaterialName ?? ''}`.trim() : ''),
      form: { hidden: false, group: '기본정보', order: FORM_ORDER.parentMaterialName, readOnly: true, visible: (row) => row.parentMaterialId != null },
      search: { hidden: true },
    },
  );
  // No 다음에 지정한 11개를 정해진 순서로 두고, 나머지 컬럼은 기존 상대 순서로 그 뒤에 둔다.
  const leadRank = new Map<string, number>(MATERIAL_GRID_LEAD_FIELDS.map((field, rank) => [field, rank]));
  const ordered = [
    ...columns.filter((column) => column.type === 'rownumber'),
    ...MATERIAL_GRID_LEAD_FIELDS
      .map((field) => columns.find((column) => column.field === field))
      .filter((column): column is F1GridColumn<MaterialRow> => column !== undefined),
    ...columns.filter((column) => column.type !== 'rownumber' && !leadRank.has(String(column.field))),
  ];
  // 조회 조건에는 맞지 않지만 품규의 품군(또는 품군의 품규)이라서 함께 보이는 행은 흐리게 표시한다.
  return ordered.map((column) => ({
    ...column,
    getCellStyle: (context) => (context.row.contextOnly
      ? { opacity: 0.55, fontStyle: 'italic' }
      : column.getCellStyle?.(context)),
    getCellProps: (context) => (context.row.contextOnly
      ? { ...column.getCellProps?.(context), title: contextOnlyHint(context.row) }
      : column.getCellProps?.(context)),
  }));
}
