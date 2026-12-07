import { useId, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Typography,
} from '@mui/material';
import { CommonDialog } from '../../../../shared/components/CommonDialog';
import type { InputOrderOption, InputOrderToggles } from '../services/workStandardRules';

export type WorkStandardInputOrderOption = InputOrderOption;

type Props = {
  options: WorkStandardInputOrderOption[];
  onClose: () => void;
  /** 사용자가 건드린 라벨만 전달한다. 건드리지 않은 라벨의 연결은 호출한 쪽이 그대로 둔다. */
  onConfirm: (toggles: InputOrderToggles) => void;
};

function stateNote(option: WorkStandardInputOrderOption): string | null {
  const parts: string[] = [];
  if (option.state === 'partial') parts.push('일부 연결');
  if (option.blockedByOther || option.state === 'other') {
    parts.push(
      option.otherProcessName
        ? `다른 공정(${option.otherProcessName})에서 사용 중`
        : '다른 공정에서 사용 중',
    );
  }
  return parts.length ? parts.join(' · ') : null;
}

export function WorkStandardInputMaterialPickerDialog({
  options,
  onClose,
  onConfirm,
}: Props) {
  const idPrefix = useId();
  /** 사용자가 건드린 라벨: true = 체크, false = 해제. 없으면 기존 연결 그대로 */
  const [touched, setTouched] = useState<Map<string, boolean>>(() => new Map());

  const isChecked = (option: WorkStandardInputOrderOption) =>
    touched.has(option.inputOrder) ? touched.get(option.inputOrder) === true : option.state === 'all';
  const isIndeterminate = (option: WorkStandardInputOrderOption) =>
    !touched.has(option.inputOrder) && option.state === 'partial';

  /** 체크 상태면 해제, 그 밖(해제·일부 연결)이면 체크한다. 일부 연결은 첫 클릭에 체크, 다음 클릭에 해제된다. */
  const toggleOption = (option: WorkStandardInputOrderOption) => {
    const checkNext = !isChecked(option) || isIndeterminate(option);
    setTouched((current) => new Map(current).set(option.inputOrder, checkNext));
  };

  const confirm = () => {
    const checked: string[] = [];
    const unchecked: string[] = [];
    touched.forEach((value, label) => (value ? checked : unchecked).push(label));
    onConfirm({ checked, unchecked });
  };

  return (
    <CommonDialog
      open
      onClose={onClose}
      title="투입원료 선택"
      size="sm"
      fullScreenOnMobile
      description="배합비에 등록된 투입순서를 선택하면 같은 투입순서의 배합비 항목이 모두 이 공정에 연결됩니다."
      actions={
        <>
          <Button
            variant="contained"
            onClick={confirm}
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
        {options.map((option, index) => {
          const note = stateNote(option);
          const noteId = `${idPrefix}-note-${index}`;
          return (
            <Box key={option.inputOrder} sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <FormControlLabel
                disabled={option.state === 'other'}
                control={
                  <Checkbox
                    checked={isChecked(option)}
                    indeterminate={isIndeterminate(option)}
                    onChange={() => toggleOption(option)}
                    slotProps={{ input: { 'aria-describedby': note ? noteId : undefined } }}
                  />
                }
                label={`${option.inputOrder} · ${option.materialNames.join(', ')}`}
              />
              {note ? (
                <Typography id={noteId} variant="caption" color="text.secondary" sx={{ pl: 4.5, mt: -0.5 }}>
                  {note}
                </Typography>
              ) : null}
            </Box>
          );
        })}
      </Box>
    </CommonDialog>
  );
}
