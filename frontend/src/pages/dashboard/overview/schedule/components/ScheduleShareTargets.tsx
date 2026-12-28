import { useEffect, useState } from 'react';
import PersonSearchOutlinedIcon from '@mui/icons-material/PersonSearchOutlined';
import { IconButton, Tooltip } from '@mui/material';
import type { EmployeePickerOption } from '../../../../../shared/components/employee-picker';
import { fetchPickerEmployees } from '../../../../../shared/components/employee-picker/employeePicker.service';
import { PersonTargetList } from '../../../../../shared/components/person-target-list/PersonTargetList';

type Target = { userId: number; userNm: string; departmentNm?: string | null; photoImage?: string | null };

type Props = {
  targets: Target[];
  disabled?: boolean;
  /** 검색 목록에서 빼는 본인. */
  selfId?: number;
  /** 아래 세 값이 없으면 보기 전용이다. */
  onAdd?: (picked: EmployeePickerOption) => void;
  onRemove?: (userId: number) => void;
  onPick?: () => void;
};

const MAX_TARGETS = 100;

const toPerson = (target: Target) => ({
  id: String(target.userId),
  name: target.userNm,
  departmentName: target.departmentNm,
  photo: target.photoImage,
});

export function ScheduleShareTargets({ targets, disabled = false, selfId, onAdd, onRemove, onPick }: Props) {
  const [employees, setEmployees] = useState<EmployeePickerOption[]>([]);
  const [failed, setFailed] = useState(false);
  const editable = Boolean(onAdd);

  useEffect(() => {
    if (!editable) return;
    const controller = new AbortController();
    fetchPickerEmployees({ departmentId: null, keyword: '' }, controller.signal)
      .then((rows) => setEmployees(rows))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [editable]);

  return (
    <PersonTargetList
      label="공유"
      targets={targets.map(toPerson)}
      options={employees.filter((row) => row.userId !== selfId).map(toPerson)}
      disabled={disabled}
      maxTargets={MAX_TARGETS}
      noOptionsText={failed ? '사원 목록을 불러오지 못했습니다. 도움창을 이용하세요.' : undefined}
      onAdd={onAdd ? (id) => {
        const picked = employees.find((row) => String(row.userId) === id);
        if (picked) onAdd(picked);
      } : undefined}
      onRemove={onRemove ? (id) => onRemove(Number(id)) : undefined}
      picker={
        <Tooltip title="사용자 도움창">
          <span>
            <IconButton aria-label="사용자 도움창" size="small" color="primary" disabled={disabled} onClick={onPick}>
              <PersonSearchOutlinedIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
      }
    />
  );
}
