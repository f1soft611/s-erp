import { useState, type ReactNode } from 'react';
import { Box, IconButton, ListItemIcon, Menu, MenuItem, TextField } from '@mui/material';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import TagRounded from '@mui/icons-material/TagRounded';
import dayjs from 'dayjs';
import type { TodoLabel, TodoList, TodoPriority } from '../types/todo';
import { PRIORITY_COLOR } from './TodoRow';

/** 아이콘 버튼으로 고른 값. 글로 적은 표시보다 먼저 쓴다. */
export type Picks = { dueDate: string | null; listId: number | null; labelIds: number[]; priority: TodoPriority | null };
export const NO_PICKS: Picks = { dueDate: null, listId: null, labelIds: [], priority: null };
type Kind = 'date' | 'list' | 'label' | 'priority';

export function QuickAddTools({ today, lists, labels, picks, schedule, onPick, onSchedule }: {
  today: string;
  lists: TodoList[];
  labels: TodoLabel[];
  picks: Picks;
  schedule: boolean;
  onPick: (patch: Partial<Picks>) => void;
  onSchedule: () => void;
}) {
  const [menu, setMenu] = useState<{ kind: Kind; anchor: HTMLElement } | null>(null);
  const close = () => setMenu(null);
  const choose = (patch: Partial<Picks>) => { onPick(patch); close(); };
  const button = (kind: Kind, label: string, icon: ReactNode, on: boolean) => (
    <IconButton size="small" aria-label={label} title={label} aria-haspopup="menu" color={on ? 'primary' : 'default'}
      onClick={(event) => setMenu({ kind, anchor: event.currentTarget })}>
      {icon}
    </IconButton>
  );
  const monday = dayjs(today).subtract((dayjs(today).day() + 6) % 7, 'day').add(7, 'day');
  const dates = [
    { label: '오늘', value: today },
    { label: '내일', value: dayjs(today).add(1, 'day').format('YYYY-MM-DD') },
    { label: '다음주 월요일', value: monday.format('YYYY-MM-DD') },
  ];
  const icon = { fontSize: 17 };

  return (
    <Box sx={{ display: 'flex', gap: 0.25, mt: 0.25 }}>
      {button('date', '기한 고르기', <CalendarTodayOutlined sx={icon} />, picks.dueDate !== null)}
      {button('list', '목록 고르기', <TagRounded sx={icon} />, picks.listId !== null)}
      {button('label', '라벨 고르기', <LocalOfferOutlined sx={icon} />, picks.labelIds.length > 0)}
      {button('priority', '우선순위 고르기', <FlagRounded sx={icon} />, picks.priority !== null)}
      <IconButton size="small" aria-label="일정에 표시" title="일정에 표시" aria-pressed={schedule}
        color={schedule ? 'primary' : 'default'} onClick={onSchedule}>
        <EventAvailableRounded sx={icon} />
      </IconButton>
      <Menu open={menu !== null} anchorEl={menu?.anchor ?? null} onClose={close}>
        {menu?.kind === 'date' ? [
          ...dates.map((date) => <MenuItem key={date.label} dense onClick={() => choose({ dueDate: date.value })}>{date.label}</MenuItem>),
          <Box key="other" sx={{ px: 2, pt: 0.5 }} onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation(); }}>
            <TextField type="date" size="small" margin="none" slotProps={{ htmlInput: { 'aria-label': '다른 날짜' } }}
              onChange={(event) => { if (event.target.value >= '2000-01-01') choose({ dueDate: event.target.value }); }} />
          </Box>,
        ] : null}
        {menu?.kind === 'list' ? (lists.length === 0 ? <MenuItem dense disabled>목록이 없습니다. #이름으로 만드세요</MenuItem>
          : lists.map((list) => (
            <MenuItem key={list.listId} dense selected={picks.listId === list.listId} onClick={() => choose({ listId: list.listId })}>
              <ListItemIcon sx={{ color: list.color || 'text.secondary' }}><TagRounded sx={icon} /></ListItemIcon>{list.name}
            </MenuItem>
          ))) : null}
        {menu?.kind === 'label' ? (labels.length === 0 ? <MenuItem dense disabled>라벨이 없습니다. @이름으로 만드세요</MenuItem>
          : labels.map((label) => (
            <MenuItem key={label.labelId} dense selected={picks.labelIds.includes(label.labelId)}
              onClick={() => choose({ labelIds: [...new Set([...picks.labelIds, label.labelId])] })}>
              <ListItemIcon><LocalOfferOutlined sx={icon} /></ListItemIcon>{label.name}
            </MenuItem>
          ))) : null}
        {menu?.kind === 'priority' ? ([1, 2, 3, 4] as const).map((value) => (
          <MenuItem key={value} dense selected={picks.priority === value} onClick={() => choose({ priority: value })}>
            <ListItemIcon sx={{ color: PRIORITY_COLOR[value] }}><FlagRounded sx={icon} /></ListItemIcon>{`p${value}`}
          </MenuItem>
        )) : null}
      </Menu>
    </Box>
  );
}
