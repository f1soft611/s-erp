import { useState } from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import {
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from '@mui/material';
import { DepartmentPickerDialog } from '../../../../../shared/components/department-picker';
import { EmployeePickerDialog, type EmployeePickerOption } from '../../../../../shared/components/employee-picker';
import type { WorkspaceGroup, WorkspaceLevel, WorkspaceMember } from '../types/workspace.types';

type PermissionGroupTableProps = {
  groups: WorkspaceGroup[];
  onChange: (groups: WorkspaceGroup[]) => void;
  /** 권한 수준 문구. 없으면 협업방 문구. */
  levelOptions?: { value: WorkspaceLevel; label: string }[];
};

const LEVEL_OPTIONS: { value: WorkspaceLevel; label: string }[] = [
  { value: 'read', label: '읽기' },
  { value: 'write', label: '저장 (글·댓글·이동)' },
  { value: 'admin', label: '방 설정' },
];

let groupSeq = 0;
const newGroupId = () => {
  groupSeq += 1;
  return `g-${Date.now().toString(36)}-${groupSeq}`;
};

const memberKey = (member: WorkspaceMember) =>
  member.kind === 'department' ? `d:${member.departmentId}` : `u:${member.userId}`;

const memberLabel = (member: WorkspaceMember) =>
  member.name?.trim() || (member.kind === 'department' ? '(알 수 없는 부서)' : '(알 수 없음)');

type PickerTarget = { groupId: string; kind: 'user' | 'department' };

export function PermissionGroupTable({ groups, onChange, levelOptions = LEVEL_OPTIONS }: PermissionGroupTableProps) {
  const [picker, setPicker] = useState<PickerTarget | null>(null);
  const patch = (id: string, partial: Partial<WorkspaceGroup>) =>
    onChange(groups.map((group) => (group.id === id ? { ...group, ...partial } : group)));

  const target = picker ? groups.find((group) => group.id === picker.groupId) : undefined;
  const selectedUsers: EmployeePickerOption[] = (target?.members ?? []).flatMap((member) =>
    member.kind === 'user'
      ? [{ userId: Number(member.userId), userNm: member.name ?? '', departmentId: null, departmentNm: '', positionCode: '', positionNm: '', employeeNo: '' }]
      : [],
  );

  const applyUsers = (values: EmployeePickerOption[]) => {
    if (!target) return;
    const departments = target.members.filter((member) => member.kind === 'department');
    const users: WorkspaceMember[] = values.map((value) => ({ kind: 'user', userId: String(value.userId), name: value.userNm }));
    patch(target.id, { members: [...users, ...departments] });
  };

  const addDepartment = (value: { departmentId: number; departmentNm: string }) => {
    if (!target) return;
    const next: WorkspaceMember = { kind: 'department', departmentId: String(value.departmentId), name: value.departmentNm };
    if (target.members.some((member) => memberKey(member) === memberKey(next))) return;
    patch(target.id, { members: [...target.members, next] });
  };

  return (
    <>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table
          size="small"
          sx={(theme) => ({
            [theme.breakpoints.up('sm')]: { minWidth: 560 },
            [theme.breakpoints.down('sm')]: {
              display: 'block',
              '& thead': { display: 'none' },
              '& tbody': { display: 'block' },
              '& tr': {
                display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gridTemplateAreas: '"name remove" "members members" "level level"',
                gap: 1, p: 1.25, mb: 1, borderRadius: 1.5, border: `1px solid ${theme.palette.divider}`,
              },
              '& td': { display: 'block', width: 'auto', p: 0, border: 0 },
              '& td:nth-of-type(1)': { gridArea: 'name' },
              '& td:nth-of-type(2)': { gridArea: 'members' },
              '& td:nth-of-type(3)': { gridArea: 'level' },
              '& td:nth-of-type(4)': { gridArea: 'remove', alignSelf: 'center' },
            },
          })}
        >
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: '24%' }}>그룹 이름</TableCell>
              <TableCell>구성원</TableCell>
              <TableCell sx={{ width: '34%' }}>권한 수준</TableCell>
              <TableCell sx={{ width: 48 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {groups.map((group) => (
              <TableRow key={group.id}>
                <TableCell>
                  <TextField
                    size="small"
                    fullWidth
                    value={group.name}
                    onChange={(event) => patch(group.id, { name: event.target.value })}
                    slotProps={{ htmlInput: { 'aria-label': '그룹 이름', maxLength: 50 } }}
                  />
                </TableCell>
                <TableCell>
                  <Stack spacing={0.75}>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {group.members.map((member) => (
                        <Chip
                          key={memberKey(member)}
                          size="small"
                          variant="outlined"
                          label={`${member.kind === 'department' ? '[부서] ' : ''}${memberLabel(member)}`}
                          onDelete={() =>
                            patch(group.id, { members: group.members.filter((item) => memberKey(item) !== memberKey(member)) })
                          }
                          deleteIcon={<DeleteOutlineRounded aria-label={`${memberLabel(member)} 제거`} />}
                        />
                      ))}
                    </Box>
                    <Stack direction="row" spacing={0.5}>
                      <Button size="small" onClick={() => setPicker({ groupId: group.id, kind: 'user' })}>
                        사원 추가
                      </Button>
                      <Button size="small" onClick={() => setPicker({ groupId: group.id, kind: 'department' })}>
                        부서 추가
                      </Button>
                    </Stack>
                  </Stack>
                </TableCell>
                <TableCell>
                  <TextField
                    select
                    size="small"
                    fullWidth
                    value={group.level}
                    onChange={(event) => patch(group.id, { level: event.target.value as WorkspaceLevel })}
                    slotProps={{ select: { native: true }, htmlInput: { 'aria-label': '권한 수준' } }}
                  >
                    {levelOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </TextField>
                </TableCell>
                <TableCell padding="none">
                  <IconButton
                    size="small"
                    aria-label="그룹 삭제"
                    onClick={() => onChange(groups.filter((item) => item.id !== group.id))}
                  >
                    <DeleteOutlineRounded fontSize="small" />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Button
        size="small"
        startIcon={<AddOutlined />}
        sx={{ mt: 1 }}
        onClick={() => onChange([...groups, { id: newGroupId(), name: '새 그룹', level: 'read', members: [] }])}
      >
        그룹 추가
      </Button>
      {picker?.kind === 'user' ? (
        <EmployeePickerDialog
          open
          selectionMode="multiple"
          title="구성원 사원 선택"
          selected={selectedUsers}
          onClose={() => setPicker(null)}
          onApply={applyUsers}
        />
      ) : null}
      {picker?.kind === 'department' ? (
        <DepartmentPickerDialog open title="구성원 부서 선택" onClose={() => setPicker(null)} onChange={addDepartment} />
      ) : null}
    </>
  );
}
