import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import HistoryEduOutlinedIcon from '@mui/icons-material/HistoryEduOutlined';
import { Box, Button, MenuItem, Paper, TextField, Typography } from '@mui/material';
import type { F1GridOption } from '../../../../shared/components/f1-grid';
import { MaterialPicker } from '../../../../shared/components/master-picker/MasterPickers';
import type { MasterPickerOption } from '../../../../shared/components/master-picker/masterPicker.types';
import { CHANGE_TYPE_OPTIONS, PRODUCT_CATEGORY_OPTIONS } from '../data/workStandard.data';
import { searchWorkStandardTargetItems } from '../services/workStandard.service';
import { ITEM_KIND_LABELS } from '../services/workStandardRules';
import type { WorkStandardHeader, WorkStandardItemKind } from '../types/workStandard.types';

type Props = {
  header: WorkStandardHeader;
  onChange: (patch: Partial<WorkStandardHeader>) => void;
  /** 품목 선택 시 호출한다. 구분·품군 참조·개정 여부는 상위(페이지)가 판단한다. */
  onSelectMaterial: (option: MasterPickerOption) => void;
  /** 전체 입력 잠금(상세보기, 권한 없음, 저장 중) */
  disabled?: boolean;
  /** 품목 변경만 잠금(수정 모드) */
  materialLocked?: boolean;
  /** 개정 모드이면 제정일자를 고정한다. */
  revising?: boolean;
  itemKind: WorkStandardItemKind | null;
  groupLabel?: string;
  /** 등록·변경 이력 요약 문구 */
  auditText?: string;
  /** 현재 작업표준서 내용을 가져와 새로 등록한다. */
  onCopy?: () => void;
  copyDisabled?: boolean;
  /** 저장된 작업표준서를 새 Revision으로 개정한다. */
  onRevise?: () => void;
  reviseDisabled?: boolean;
};

export function WorkStandardBasicInfo({
  header,
  onChange,
  onSelectMaterial,
  disabled = false,
  materialLocked = false,
  revising = false,
  itemKind,
  groupLabel,
  auditText,
  onCopy,
  copyDisabled = true,
  onRevise,
  reviseDisabled = true,
}: Props) {
  const materialValue: MasterPickerOption | null = header.materialCode
    ? { id: header.materialId ?? 0, code: header.materialCode, name: header.materialName }
    : null;
  const textProps = (field: keyof WorkStandardHeader) => ({
    size: 'small' as const,
    value: header[field] ?? '',
    disabled,
    onChange: (event: { target: { value: string } }) =>
      onChange({ [field]: event.target.value } as Partial<WorkStandardHeader>),
  });
  const dateProps = (field: keyof WorkStandardHeader) => ({
    ...textProps(field),
    type: 'date',
    slotProps: { inputLabel: { shrink: true } },
  });
  const readOnlyProps = { size: 'small' as const, slotProps: { input: { readOnly: true } } };

  return (
    <Paper
      variant="outlined"
      aria-label="작업표준서 기본정보"
      component="section"
      sx={{ p: 2, minWidth: 0, borderRadius: 1 }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
          mb: 2,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'baseline',
            flexWrap: 'wrap',
            columnGap: 1.5,
            minWidth: 0,
          }}
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            작업표준서 기본정보
          </Typography>
          {auditText ? (
            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {auditText}
            </Typography>
          ) : null}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ml: 'auto' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopyOutlinedIcon fontSize="small" />}
            disabled={copyDisabled}
            onClick={onCopy}
          >
            복사
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<HistoryEduOutlinedIcon fontSize="small" />}
            disabled={reviseDisabled}
            onClick={onRevise}
          >
            버전 개정
          </Button>
        </Box>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
          columnGap: 2,
          rowGap: 1,
          '& > .MuiFormControl-root': { m: 0 },
          '& > .MuiStack-root': { mt: 0 },
        }}
      >
        <TextField
          label="품목코드"
          value={header.materialCode || '품목 선택 시 자동 입력'}
          {...readOnlyProps}
        />
        <MaterialPicker
          value={materialValue}
          search={searchWorkStandardTargetItems}
          triggerMode="icon"
          disabled={disabled || materialLocked}
          required
          onChange={onSelectMaterial}
        />
        <TextField label="구분" value={itemKind ? ITEM_KIND_LABELS[itemKind] : ''} {...readOnlyProps} />
        {itemKind === 'child' ? (
          <TextField label="상위 품군" value={groupLabel ?? ''} {...readOnlyProps} />
        ) : null}
        <TextField label="품목계정" value={header.itemAccount} {...readOnlyProps} />
        <TextField label="규격" value={header.spec} {...readOnlyProps} />
        <SelectField label="제품구분" options={PRODUCT_CATEGORY_OPTIONS} {...textProps('productCategory')} />
        <TextField label="Revision No" value={`Rev. ${header.revision}`} {...readOnlyProps} />
        <SelectField label="변경구분" required options={CHANGE_TYPE_OPTIONS} {...textProps('changeType')} />
        <TextField label="관리번호" required {...textProps('managementNo')} />
        <TextField label="적용시작일" required {...dateProps('applyStartDt')} />
        <TextField label="적용종료일" {...dateProps('applyEndDt')} />
        <TextField label="제정일자" {...dateProps('establishedDt')} disabled={disabled || revising} />
        <TextField label="개정일자" {...dateProps('revisedDt')} />
        <TextField label="생산책임자" {...textProps('productionManager')} />
        <TextField label="담당연구원" {...textProps('researcher')} />
        <TextField label="영업담당자" {...textProps('salesManager')} />
      </Box>
    </Paper>
  );
}

type SelectFieldProps = {
  label: string;
  options: F1GridOption[];
  required?: boolean;
  size: 'small';
  value: unknown;
  disabled: boolean;
  onChange: (event: { target: { value: string } }) => void;
};

function SelectField({ options, value, ...props }: SelectFieldProps) {
  return (
    <TextField select {...props} value={String(value ?? '')}>
      <MenuItem value="">
        <em>선택</em>
      </MenuItem>
      {options.map((option) => (
        <MenuItem key={String(option.value)} value={String(option.value)}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
