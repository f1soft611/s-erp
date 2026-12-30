import { Box, Button, IconButton, List, ListItemButton, ListItemText, Stack, Typography } from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import InboxRounded from '@mui/icons-material/InboxRounded';
import ListAltRounded from '@mui/icons-material/ListAltRounded';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import TagRounded from '@mui/icons-material/TagRounded';
import TodayRounded from '@mui/icons-material/TodayRounded';
import type { ReactNode } from 'react';
import { groupTodos, type TodoView } from '../data/todoViews';
import type { TodoBoard, TodoLabel, TodoList } from '../types/todo';

const FIXED: { view: TodoView; label: string; icon: ReactNode; color: string }[] = [
  { view: 'today', label: '오늘', icon: <TodayRounded />, color: 'success.main' },
  { view: 'upcoming', label: '다음', icon: <CalendarMonthRounded />, color: 'secondary.main' },
  { view: 'all', label: '전체', icon: <ListAltRounded />, color: 'primary.main' },
  { view: 'completed', label: '완료', icon: <CheckCircleOutlineRounded />, color: 'text.secondary' },
  { view: 'inbox', label: '기본함', icon: <InboxRounded />, color: 'info.main' },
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
  const item = (target: TodoView, label: string, icon: ReactNode, color: string, actions?: { edit: () => void; remove: () => void }) => (
    <Stack key={target} direction="row" sx={{ alignItems: 'center', '& .todo-actions': { opacity: 0 },
      '&:hover .todo-actions, &:focus-within .todo-actions': { opacity: 1 }, '@media (hover: none)': { '& .todo-actions': { opacity: 1 } } }}>
      <ListItemButton dense selected={view === target} onClick={() => onSelect(target)}
        sx={{ borderRadius: 1.5, minWidth: 0, gap: 1, mb: 0.25, '&.Mui-selected .MuiListItemText-primary': { fontWeight: 800 } }}>
        <Box component="span" sx={{ display: 'flex', color, flexShrink: 0, '& svg': { fontSize: 18 } }}>{icon}</Box>
        <ListItemText primary={label} slotProps={{ primary: { noWrap: true } }} />
        {target !== 'completed' && count(target) > 0 ? <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>{count(target)}</Typography> : null}
      </ListItemButton>
      {actions ? (
        <Box className="todo-actions" sx={{ display: 'flex', flexShrink: 0 }}>
          <IconButton size="small" aria-label={`${label} 이름 변경`} onClick={actions.edit}><EditOutlined sx={{ fontSize: 15 }} /></IconButton>
          <IconButton size="small" aria-label={`${label} 삭제`} onClick={actions.remove}><DeleteOutlineRounded sx={{ fontSize: 15 }} /></IconButton>
        </Box>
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
    <Box component="nav" aria-label="할 일 보기" sx={{ minHeight: 0, overflowY: 'auto', p: 1, bgcolor: 'action.hover' }}>
      <List disablePadding>{FIXED.map((fixed) => item(fixed.view, fixed.label, fixed.icon, fixed.color))}</List>
      {heading('내 목록', '목록 추가', onAddList)}
      <List disablePadding>
        {board.lists.map((list) => item(`list:${list.listId}`, list.name, <TagRounded />, list.color || 'text.secondary', { edit: () => onEditList(list), remove: () => onDeleteList(list) }))}
      </List>
      {heading('라벨', '라벨 추가', onAddLabel)}
      <List disablePadding>
        {board.labels.map((label) => item(`label:${label.labelId}`, label.name, <LocalOfferOutlined />, 'text.secondary', { edit: () => onEditLabel(label), remove: () => onDeleteLabel(label) }))}
      </List>
    </Box>
  );
}
