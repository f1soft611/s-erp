import { useState, type ReactNode } from 'react';
import { Box, IconButton, ListItemIcon, Menu, MenuItem, TextField } from '@mui/material';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import RepeatRounded from '@mui/icons-material/RepeatRounded';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import TagRounded from '@mui/icons-material/TagRounded';
import dayjs from 'dayjs';
import { FormDateField } from '../../../../../shared/components/FormDateField';
import { normalizeFormDate } from '../../../../../shared/components/formDateUtils';
import { REPEAT_LABEL, REPEATS, type TodoLabel, type TodoList, type TodoPriority, type TodoRepeat } from '../types/todo';
import { PRIORITY_COLOR } from './TodoRow';

/** 아이콘 버튼으로 고른 값. 글로 적은 표시보다 먼저 쓴다. */
export type Picks = { dueDate: string | null; listId: number | null; labelIds: number[]; priority: TodoPriority | null; repeat: TodoRepeat | null; remindTime: string | null };
export const NO_PICKS: Picks = { dueDate: null, listId: null, labelIds: [], priority: null, repeat: null, remindTime: null };
type Kind = 'date' | 'remind' | 'repeat' | 'list' | 'label' | 'priority';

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
  const [otherDate, setOtherDate] = useState('');
  const close = () => { setMenu(null); setOtherDate(''); };
  const choose = (patch: Partial<Picks>) => { onPick(patch); close(); };
  // 다 적었거나 달력에서 고른 날짜만 정한다.
  const chooseDate = (value: string) => {
    setOtherDate(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(value) && normalizeFormDate(value).date && value >= '2000-01-01') choose({ dueDate: value });
  };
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
      {button('remind', '알림 고르기', <NotificationsNoneRounded sx={icon} />, picks.remindTime !== null)}
      {button('repeat', '반복 고르기', <RepeatRounded sx={icon} />, picks.repeat !== null)}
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
          <Box key="other" sx={{ px: 2, pt: 1, width: 200 }} onKeyDown={(event) => {
            if (event.key !== 'Escape') event.stopPropagation();
            if (event.key === 'Enter') chooseDate(normalizeFormDate(otherDate).date);
          }}>
            <FormDateField label="다른 날짜" required={false} value={otherDate} onChange={chooseDate} />
          </Box>,
        ] : null}
        {menu?.kind === 'remind' ? [
          ...['09:00', '12:00', '14:00', '18:00'].map((time) => <MenuItem key={time} dense onClick={() => choose({ remindTime: time })}>{time}</MenuItem>),
          <Box key="other" sx={{ px: 2, pt: 0.5 }} onKeyDown={(event) => { if (event.key !== 'Escape') event.stopPropagation(); }}>
            {/* 시와 분을 다 적기 전에 닫히지 않도록 Enter로 정한다. */}
            <TextField type="time" size="small" margin="none" helperText="Enter로 적용" slotProps={{ htmlInput: { 'aria-label': '다른 시각' } }}
              onKeyDown={(event) => {
                const { value } = event.target as HTMLInputElement;
                if (event.key === 'Enter' && value) choose({ remindTime: value });
              }} />
          </Box>,
        ] : null}
        {menu?.kind === 'repeat' ? REPEATS.map((type) => (
          <MenuItem key={type} dense selected={picks.repeat === type} onClick={() => choose({ repeat: type })}>{REPEAT_LABEL[type]}</MenuItem>
        )) : null}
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
