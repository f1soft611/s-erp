import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import { CommonDialog } from '../../../../shared/components/CommonDialog';

export type WorkStandardInputOrderOption = {
  inputOrder: string;
  materialName: string;
};

type Props = {
  options: WorkStandardInputOrderOption[];
  value: string;
  onClose: () => void;
  onConfirm: (value: string) => void;
};

export function WorkStandardInputMaterialPickerDialog({
  options,
  value,
  onClose,
  onConfirm,
}: Props) {
  const [selectedValues, setSelectedValues] = useState(
    () => new Set(value.split('>').map((item) => item.trim()).filter(Boolean)),
  );

  const toggleOption = (inputOrder: string, checked: boolean) => {
    setSelectedValues((current) => {
      const next = new Set(current);
      if (checked) next.add(inputOrder);
      else next.delete(inputOrder);
      return next;
    });
  };

  return (
    <CommonDialog
      open
      onClose={onClose}
      title="투입원료 선택"
      size="sm"
      fullScreenOnMobile
      description="배합비에 등록된 투입순서를 선택합니다."
      actions={
        <>
          <Button
            variant="contained"
            onClick={() =>
              onConfirm(
                options
                  .filter((option) => selectedValues.has(option.inputOrder))
                  .map((option) => option.inputOrder)
                  .join(' > '),
              )
            }
          >
            선택
          </Button>
          <Button onClick={onClose}>닫기</Button>
        </>
      }
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
        {options.length === 0 ? (
          <Alert severity="info">투입순서가 지정된 배합비 항목이 없습니다.</Alert>
        ) : null}
        {options.map((option) => (
          <FormControlLabel
            key={option.inputOrder}
            control={
              <Checkbox
                checked={selectedValues.has(option.inputOrder)}
                onChange={(event) =>
                  toggleOption(option.inputOrder, event.target.checked)
                }
              />
            }
            label={`${option.inputOrder} · ${option.materialName}`}
          />
        ))}
      </Box>
    </CommonDialog>
  );
}
