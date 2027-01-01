import { useState } from 'react';
import { Box, TextField } from '@mui/material';
import { DepartmentPickerDialog } from '../../../../../shared/components/department-picker';
import { EmployeePickerDialog } from '../../../../../shared/components/employee-picker';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { layoutByRole, pickUser, type FieldLabels, type FieldValues } from '../data/roomFields';
import type { WorkspaceField, WorkspaceRoom } from '../types/workspace.types';
import { ProgressInput } from './ProgressInput';

type Props = {
  fields: WorkspaceField[];
  /** 역할 지정 항목은 `담당자 · 진행률`, `시작일 · 종료일`로 짝지어 보인다. */
  roles?: WorkspaceRoom;
  values: FieldValues;
  labels: FieldLabels;
  onChange: (values: FieldValues, labels: FieldLabels) => void;
};

/** 글 작성·수정 창의 항목 입력칸. */
export function PostFieldInputs({ fields, roles, values, labels, onChange }: Props) {
  const [picking, setPicking] = useState<WorkspaceField | null>(null);
  const set = (nextValues: FieldValues, nextLabels: FieldLabels = {}) =>
    onChange({ ...values, ...nextValues }, { ...labels, ...nextLabels });
  const pickDepartment = (department: { departmentId: number; departmentNm: string } | null) => {
    if (picking) set({ [picking.key]: department?.departmentId ?? null }, { [picking.key]: department?.departmentNm ?? '' });
  };

  const layout = layoutByRole(fields, roles ?? ({} as WorkspaceRoom));
  const control = (field: WorkspaceField) => {
      const common = { label: field.name, size: 'small' as const, margin: 'none' as const, fullWidth: true, required: field.required };
      const value = values[field.key] ?? '';
      if (field.type === 'SELECT') {
        return (
          <TextField {...common} select value={value} onChange={(event) => set({ [field.key]: event.target.value })}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}>
            <option value="">선택 안 함</option>
            {field.options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </TextField>
        );
      }
      if (field.type === 'USER' || field.type === 'DEPARTMENT') {
        return (
          <TextField {...common} value={value === '' ? '' : (labels[field.key] ?? '')} placeholder="눌러서 선택"
            onClick={() => setPicking(field)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setPicking(field);
              }
            }}
            slotProps={{ htmlInput: { readOnly: true, style: { cursor: 'pointer' } }, inputLabel: { shrink: true } }} />
        );
      }
      if (field.type === 'PROGRESS') {
        return <ProgressInput label={field.name} required={field.required} value={String(value)}
          onChange={(next) => set({ [field.key]: next })} />;
      }
      if (field.type === 'DATE') {
        return <FormDateField label={field.name} required={field.required} value={String(value)} onChange={(next) => set({ [field.key]: next })} />;
      }
      return (
        <TextField {...common} value={value}
          onChange={(event) => set({ [field.key]: event.target.value })}
          slotProps={{
            htmlInput: field.type === 'NUMBER' ? { inputMode: 'decimal' } : { maxLength: field.type === 'TEXT' ? 1000 : undefined },
          }} />
      );
  };

  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, flexShrink: 0 }}>
      {layout.fields.map((field) => (
        <Box key={field.key} sx={{ minWidth: 0, gridColumnStart: layout.rowStarts.has(field.key) ? { sm: 1 } : undefined }}>
          {control(field)}
        </Box>
      ))}
      <EmployeePickerDialog
        open={picking?.type === 'USER'}
        onClose={() => setPicking(null)}
        onChange={(user) => {
          if (!picking) return;
          const patch = pickUser(fields, picking.key, user);
          set(patch.values, patch.labels);
        }}
        onClear={() => {
          if (!picking) return;
          const patch = pickUser(fields, picking.key, null);
          set(patch.values, patch.labels);
        }}
      />
      <DepartmentPickerDialog
        open={picking?.type === 'DEPARTMENT'}
        onClose={() => setPicking(null)}
        onChange={pickDepartment}
        onClear={() => pickDepartment(null)}
      />
    </Box>
  );
}
