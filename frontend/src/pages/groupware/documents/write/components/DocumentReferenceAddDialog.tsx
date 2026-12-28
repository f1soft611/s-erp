import { Alert, Box, Button } from '@mui/material';
import type { F1GridUserOption } from '@f1soft/f1-grid/types/grid.types';
import { CommonDialog } from '../../../../../shared/components/CommonDialog';
import { PersonTargetList } from '../../../../../shared/components/person-target-list/PersonTargetList';
import { DocumentReferencePickerButton } from './DocumentReferencePickerButton';

type DocumentReferenceAddDialogProps = {
  open: boolean;
  options: F1GridUserOption[];
  selectedUserIds: string[];
  error?: string;
  info?: string;
  isSubmitting: boolean;
  onSelectionChange: (userIds: string[]) => void;
  onClose: () => void;
  onSubmit: () => void;
};

const toPerson = (user: F1GridUserOption) => ({
  id: String(user.value),
  name: user.label,
  departmentName: user.departmentName,
  photo: user.avatarUrl,
});

export function DocumentReferenceAddDialog({
  open,
  options,
  selectedUserIds,
  error,
  info,
  isSubmitting,
  onSelectionChange,
  onClose,
  onSubmit,
}: DocumentReferenceAddDialogProps) {
  const people = options.map(toPerson);
  const targets = selectedUserIds.flatMap((id) => people.find((person) => person.id === id) ?? []);

  return (
    <CommonDialog
      open={open}
      onClose={() => !isSubmitting && onClose()}
      title="참조자 추가"
      titleId="document-reference-add-title"
      size="sm"
      actions={
        <>
          <Button
            variant="contained"
            onClick={onSubmit}
            disabled={isSubmitting || selectedUserIds.length === 0}
          >
            {isSubmitting ? '추가 중...' : '참조자 추가'}
          </Button>
          <Button onClick={onClose} disabled={isSubmitting}>
            취소
          </Button>
        </>
      }
    >
        <Box sx={{ pt: 1 }}>
          <PersonTargetList
            label="참조"
            targets={targets}
            options={people}
            disabled={isSubmitting || options.length === 0}
            onAdd={(id) => onSelectionChange([...selectedUserIds, id])}
            onRemove={(id) => onSelectionChange(selectedUserIds.filter((userId) => userId !== id))}
            picker={
              <DocumentReferencePickerButton
                borderless
                userOptions={options}
                referenceUserIds={selectedUserIds}
                onApply={onSelectionChange}
                disabled={isSubmitting || options.length === 0}
              />
            }
          />
        </Box>
        {options.length === 0 && (
          <Alert severity="info" sx={{ mt: 1 }}>
            추가할 수 있는 사용자가 없습니다.
          </Alert>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {error}
          </Alert>
        )}
        {info && (
          <Alert severity="info" sx={{ mt: 1 }}>
            {info}
          </Alert>
        )}
    </CommonDialog>
  );
}
