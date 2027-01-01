import { Avatar } from '@mui/material';
import type { WorkspaceColumn, WorkspaceFieldGroup } from '../types/workspace.types';
import { WorkspaceColorPicker } from './WorkspaceColorPicker';

type Props = {
  column: WorkspaceColumn;
  group?: WorkspaceFieldGroup;
  showPhoto: boolean;
  onColorChange: (color: string | null) => void;
};

/** 항목으로 묶은 칸의 머리: 색 고르기(본인에게만 적용)와 사용자 사진. */
export function KanbanGroupHeader({ column, group, showPhoto, onColorChange }: Props) {
  return (
    <>
      <WorkspaceColorPicker value={column.color} ariaLabel={`${column.name} 칸 색상`} onChange={onColorChange} />
      {showPhoto && group && group.value !== '' ? (
        <Avatar src={group.profileImage ?? undefined} alt="" sx={{ width: 22, height: 22, fontSize: 11 }}>
          {group.label.slice(0, 1)}
        </Avatar>
      ) : null}
    </>
  );
}
