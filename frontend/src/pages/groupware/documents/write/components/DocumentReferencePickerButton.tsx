import { useState } from 'react';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import { IconButton, Tooltip, Typography } from '@mui/material';
import type { F1GridUserOption } from '@f1soft/f1-grid/types/grid.types';
import { EmployeePickerDialog, type EmployeePickerOption } from '../../../../../shared/components/employee-picker';

type DocumentReferencePickerButtonProps = {
  userOptions: F1GridUserOption[];
  referenceUserIds: string[];
  onApply: (referenceUserIds: string[]) => void;
  disabled?: boolean;
  /** 일정 공유처럼 테두리 없는 작은 아이콘 */
  borderless?: boolean;
};

export function DocumentReferencePickerButton({
  userOptions,
  referenceUserIds,
  onApply,
  disabled = false,
  borderless = false,
}: DocumentReferencePickerButtonProps) {
  const [open, setOpen] = useState(false);
  const [excludedCount, setExcludedCount] = useState(0);

  const toPickerOption = (userId: string): EmployeePickerOption => {
    const user = userOptions.find((option) => String(option.value) === userId);
    return {
      userId: Number(userId),
      userNm: user?.label ?? '',
      departmentId: null,
      departmentNm: user?.departmentName ?? '',
      positionCode: '',
      positionNm: '',
      employeeNo: '',
    };
  };

  // 결재자·기안자 등 참조 후보가 아닌 사람은 제외한다. 이미 참조자인 사람은 그대로 둔다.
  const apply = (picked: EmployeePickerOption[]) => {
    const allowed = new Set([
      ...userOptions.map((option) => String(option.value)),
      ...referenceUserIds,
    ]);
    const ids = picked.map((option) => String(option.userId));
    const accepted = ids.filter((id) => allowed.has(id));
    setExcludedCount(ids.length - accepted.length);
    onApply(accepted);
  };

  return (
    <>
      <Tooltip title="사용자 도움창">
        <span>
          <IconButton
            aria-label="사용자 도움창"
            color="primary"
            size={borderless ? 'small' : 'medium'}
            disabled={disabled}
            onClick={() => {
              setExcludedCount(0);
              setOpen(true);
            }}
            sx={borderless ? undefined : { border: 1, borderColor: 'divider', borderRadius: 1, width: 40, height: 40, flexShrink: 0 }}
          >
            <PersonSearchOutlinedIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      {excludedCount > 0 && (
        <Typography role="status" variant="caption" color="warning.main" sx={{ flexBasis: '100%', order: 1 }}>
          {excludedCount}명은 참조자로 지정할 수 없어 제외했습니다.
        </Typography>
      )}
      <EmployeePickerDialog
        open={open}
        onClose={() => setOpen(false)}
        title="참조자 선택"
        selectionMode="multiple"
        selected={referenceUserIds.map(toPickerOption)}
        onApply={apply}
      />
    </>
  );
}
