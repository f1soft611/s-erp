import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import HistoryEduOutlinedIcon from '@mui/icons-material/HistoryEduOutlined';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import SearchIcon from '@mui/icons-material/Search';
import { Box, Button, IconButton, InputAdornment, Paper, TextField, Tooltip, Typography } from '@mui/material';
import { useState } from 'react';
import type { F1GridOption } from '../../../../shared/components/f1-grid';
import { EmployeePickerDialog, type EmployeePickerOption } from '../../../../shared/components/employee-picker';
import { FormDateField } from '../../../../shared/components/FormDateField';
import { MaterialSelectDialog, type MaterialPickerOption } from '../../../../shared/components/material-picker';
import { MANAGEMENT_NO_MAX_LENGTH, MANAGEMENT_NO_REQUIRED_MESSAGE } from '../services/workStandardRules';
import type { WorkStandardHeader, WorkStandardItemKind } from '../types/workStandard.types';

type Props = {
  header: WorkStandardHeader;
  onChange: (patch: Partial<WorkStandardHeader>) => void;
  /** 품목 선택 시 호출한다. 구분·품군 참조·개정 여부는 상위(페이지)가 판단한다. */
  onSelectMaterial: (option: MaterialPickerOption) => void;
  /** 변경구분 표시명 조회용(WORK_STANDARD_CHANGE_TYPE). 기본정보에서는 변경구분을 바꾸지 않는다. */
  changeTypeOptions: F1GridOption[];
  commonCodeLoading?: boolean;
  /** 전체 입력 잠금(상세보기, 권한 없음, 저장 중) */
  disabled?: boolean;
  /** 품목 변경만 잠금(수정 모드) */
  materialLocked?: boolean;
  /** 개정 모드이면 제정일자를 고정한다. */
  revising?: boolean;
  validationMessages?: string[];
  itemKind: WorkStandardItemKind | null;
  groupLabel?: string;
  /** 등록·변경 이력 요약 문구 */
  auditText?: string;
  /** 현재 작업표준서 내용을 가져와 새로 등록한다. */
  onCopy?: () => void;
  copyDisabled?: boolean;
  /** 저장된 작업표준서의 버전 갱신(새 Revision)을 시작한다. */
  onRevise?: () => void;
  reviseDisabled?: boolean;
};

export function WorkStandardBasicInfo({
  header,
  onChange,
  onSelectMaterial,
  changeTypeOptions,
  commonCodeLoading = false,
  disabled = false,
  materialLocked = false,
  revising = false,
  validationMessages = [],
  itemKind,
  groupLabel,
  auditText,
  onCopy,
  copyDisabled = true,
  onRevise,
  reviseDisabled = true,
}: Props) {
  const [materialPickerOpen, setMaterialPickerOpen] = useState(false);
  const [employeePickerRole, setEmployeePickerRole] = useState<'productionManager' | 'researcher' | 'salesManager' | null>(null);
  const readOnlyProps = { size: 'small' as const, slotProps: { input: { readOnly: true } } };
  const employeeRoles = {
    productionManager: { label: '생산책임자', nameField: 'productionManager', idField: 'productionManagerId' },
    researcher: { label: '담당연구원', nameField: 'researcher', idField: 'researcherId' },
    salesManager: { label: '영업담당자', nameField: 'salesManager', idField: 'salesManagerId' },
  } as const;
  const activeEmployee = employeePickerRole ? employeeRoles[employeePickerRole] : null;
  const materialError = validationMessages.includes('품목을 선택해 주세요.')
    ? '품목을 선택해 주세요.'
    : undefined;
  const managementNoError = validationMessages.includes(MANAGEMENT_NO_REQUIRED_MESSAGE)
    ? MANAGEMENT_NO_REQUIRED_MESSAGE
    : undefined;
  const changeTypeError = validationMessages.includes('변경구분을 선택해 주세요.')
    ? '변경구분을 선택해 주세요.'
    : undefined;
  const changeTypeLabel =
    changeTypeOptions.find((option) => String(option.value) === header.changeTypeCode)?.label ?? header.changeType;
  const applyStartDateError = validationMessages.includes('적용시작일을 입력해 주세요.')
    ? '적용시작일을 입력해 주세요.'
    : undefined;
  const handleEmployeeChange = (employee: EmployeePickerOption) => {
    if (!activeEmployee) return;
    onChange({
      [activeEmployee.nameField]: employee.userNm,
      [activeEmployee.idField]: employee.userId,
    } as Partial<WorkStandardHeader>);
    setEmployeePickerRole(null);
  };
  const handleEmployeeClear = () => {
    if (!activeEmployee) return;
    onChange({
      [activeEmployee.nameField]: '',
      [activeEmployee.idField]: null,
    } as Partial<WorkStandardHeader>);
    setEmployeePickerRole(null);
  };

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
            버전 갱신
          </Button>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box role="group" aria-label="기본정보 행 1" sx={fieldRowSx}>
          <TextField
            label="작업표준서 번호"
            value={header.workStandardNo || '저장 시 자동 발급'}
            {...readOnlyProps}
          />
          <TextField
            label="관리번호"
            size="small"
            required
            value={header.managementNo}
            disabled={disabled}
            error={Boolean(managementNoError)}
            helperText={managementNoError}
            slotProps={{ htmlInput: { maxLength: MANAGEMENT_NO_MAX_LENGTH } }}
            onChange={(event) => onChange({ managementNo: event.target.value })}
          />
          <TextField label="Revision No" value={`Rev. ${header.revision}`} {...readOnlyProps} />
          <TextField
            label="변경구분"
            required
            value={commonCodeLoading ? header.changeType : changeTypeLabel}
            error={Boolean(changeTypeError)}
            helperText={changeTypeError}
            {...readOnlyProps}
          />
        </Box>
        <Box role="group" aria-label="기본정보 행 2" sx={fieldRowSx}>
          <TextField
            label="품목코드"
            value={header.materialCode || '품목 선택 시 자동 입력'}
            {...readOnlyProps}
          />
          <TextField
            label="품목"
            size="small"
            fullWidth
            required
            error={Boolean(materialError)}
            helperText={materialError}
            value={header.materialCode ? `${header.materialCode} · ${header.materialName}` : ''}
            slotProps={{
              input: {
                readOnly: true,
                className: disabled || materialLocked ? undefined : 'app-selectable-readonly',
                endAdornment: (
                  <InputAdornment position="end">
                    <Tooltip title="품목 선택">
                      <span>
                        <IconButton
                          aria-label="품목 선택"
                          disabled={disabled || materialLocked}
                          edge="end"
                          onClick={() => setMaterialPickerOpen(true)}
                          size="small"
                        >
                          <SearchIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </InputAdornment>
                ),
              },
            }}
          />
          <TextField label="규격" value={header.spec} {...readOnlyProps} />
          <TextField label="품목계정" value={header.itemAccount} {...readOnlyProps} />
        </Box>
        <Box role="group" aria-label="기본정보 행 3" sx={fieldRowSx}>
          <FormDateField
            label="적용시작일"
            required
            value={header.applyStartDt}
            error={applyStartDateError}
            disabled={disabled}
            onChange={(value) => onChange({ applyStartDt: value })}
          />
          <FormDateField
            label="적용종료일"
            required={false}
            value={header.applyEndDt}
            disabled={disabled}
            onChange={(value) => onChange({ applyEndDt: value })}
          />
          <FormDateField
            label="제정일자"
            required={false}
            value={header.establishedDt}
            disabled={disabled || revising}
            onChange={(value) => onChange({ establishedDt: value })}
          />
          <FormDateField
            label="개정일자"
            required={false}
            value={header.revisedDt}
            disabled={disabled}
            onChange={(value) => onChange({ revisedDt: value })}
          />
        </Box>
        <Box role="group" aria-label="기본정보 행 4" sx={fieldRowSx}>
          {(Object.keys(employeeRoles) as (keyof typeof employeeRoles)[]).map((role) => {
            const field = employeeRoles[role];
            return (
              <TextField
                key={role}
                label={field.label}
                size="small"
                value={header[field.nameField] ?? ''}
                disabled={disabled}
                slotProps={{
                  input: {
                    readOnly: true,
                    className: disabled ? undefined : 'app-selectable-readonly',
                    endAdornment: (
                      <InputAdornment position="end">
                        <Tooltip title={`${field.label} 선택`}>
                          <span>
                            <IconButton
                              aria-label={`${field.label} 선택`}
                              disabled={disabled}
                              edge="end"
                              onClick={() => setEmployeePickerRole(role)}
                              size="small"
                            >
                              <PersonSearchOutlinedIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            );
          })}
        </Box>
        <Box role="group" aria-label="기본정보 추가 정보" sx={fieldRowSx}>
          {itemKind === 'child' ? (
            <TextField label="상위 품군" value={groupLabel ?? ''} {...readOnlyProps} />
          ) : null}
        </Box>
      </Box>
      <MaterialSelectDialog
        open={materialPickerOpen}
        onClose={() => setMaterialPickerOpen(false)}
        materialTypeCodes={['PRODUCT', 'SEMI']}
        onChange={(option) => {
          setMaterialPickerOpen(false);
          onSelectMaterial(option);
        }}
      />
      {activeEmployee ? (
        <EmployeePickerDialog
          open={!disabled}
          title={`${activeEmployee.label} 선택`}
          onClose={() => setEmployeePickerRole(null)}
          onChange={handleEmployeeChange}
          onClear={handleEmployeeClear}
        />
      ) : null}
    </Paper>
  );
}

const fieldRowSx = {
  display: 'grid',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr)',
    sm: 'repeat(2, minmax(0, 1fr))',
    lg: 'repeat(5, minmax(0, 1fr))',
  },
  columnGap: 2,
  rowGap: 1,
  '& > .MuiFormControl-root': { m: 0 },
  '& > .MuiStack-root': { mt: 0 },
};
