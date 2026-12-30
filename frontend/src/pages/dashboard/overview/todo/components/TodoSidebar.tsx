import { Box, Button, IconButton, List, ListItemButton, ListItemText, Stack, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { groupTodos, type TodoView } from '../data/todoViews';
import type { TodoBoard, TodoLabel, TodoList } from '../types/todo';

const FIXED: { view: TodoView; label: string }[] = [
  { view: 'today', label: '오늘' }, { view: 'upcoming', label: '다음' }, { view: 'all', label: '전체' },
  { view: 'completed', label: '완료' }, { view: 'inbox', label: '기본함' },
];

export function TodoSidebar({ board, today, view, onSelect, onAddList, onEditList, onDeleteList, onAddLabel, onEditLabel, onDeleteLabel }: {
  board: TodoBoard;
  today: string;
  view: TodoView;
  onSelect: (view: TodoView) => void;
  onAddList: () => void;
  onEditList: (list: TodoList) => void;
  onDeleteList: (list: TodoList) => void;
  onAddLabel: () => void;
  onEditLabel: (label: TodoLabel) => void;
  onDeleteLabel: (label: TodoLabel) => void;
}) {
  const count = (target: TodoView) => groupTodos(board, target, today).reduce((sum, group) => sum + group.todos.length, 0);
  const item = (target: TodoView, label: string, actions?: { edit: () => void; remove: () => void }, color?: string | null) => (
    <Stack key={target} direction="row" sx={{ alignItems: 'center' }}>
      <ListItemButton dense selected={view === target} onClick={() => onSelect(target)} sx={{ borderRadius: 1, minWidth: 0, gap: 0.75 }}>
        {color ? <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} /> : null}
        <ListItemText primary={label} slotProps={{ primary: { noWrap: true } }} />
        {target !== 'completed' && count(target) > 0 ? <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>{count(target)}</Typography> : null}
      </ListItemButton>
      {actions ? (
        <>
          <IconButton size="small" aria-label={`${label} 이름 변경`} onClick={actions.edit}><EditOutlined sx={{ fontSize: 15 }} /></IconButton>
          <IconButton size="small" aria-label={`${label} 삭제`} onClick={actions.remove}><DeleteOutlineRounded sx={{ fontSize: 15 }} /></IconButton>
        </>
      ) : null}
    </Stack>
  );
  const heading = (title: string, addLabel: string, onAdd: () => void) => (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mt: 1.5, px: 1 }}>
      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: 'text.secondary' }}>{title}</Typography>
      <Button size="small" startIcon={<AddRounded />} aria-label={addLabel} onClick={onAdd} sx={{ minWidth: 0 }}>추가</Button>
    </Stack>
  );
  return (
    <Box component="nav" aria-label="할 일 보기" sx={{ minHeight: 0, overflowY: 'auto', p: 1 }}>
      <List disablePadding>{FIXED.map((fixed) => item(fixed.view, fixed.label))}</List>
      {heading('내 목록', '목록 추가', onAddList)}
      <List disablePadding>
        {board.lists.map((list) => item(`list:${list.listId}`, list.name, { edit: () => onEditList(list), remove: () => onDeleteList(list) }, list.color))}
      </List>
      {heading('라벨', '라벨 추가', onAddLabel)}
      <List disablePadding>
        {board.labels.map((label) => item(`label:${label.labelId}`, label.name, { edit: () => onEditLabel(label), remove: () => onDeleteLabel(label) }))}
      </List>
    </Box>
  );
}
