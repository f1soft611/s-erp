import type { ReactNode } from 'react';
import { Box, ButtonBase, Checkbox, Typography } from '@mui/material';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import CheckRounded from '@mui/icons-material/CheckRounded';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import RepeatRounded from '@mui/icons-material/RepeatRounded';
import TagRounded from '@mui/icons-material/TagRounded';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import dayjs from 'dayjs';
import { dateTitle } from '../data/todoViews';
import { REPEAT_LABEL, type Todo } from '../types/todo';

export const PRIORITY_COLOR = { 1: 'error.main', 2: 'warning.main', 3: 'info.main', 4: 'text.disabled' } as const;

function dueOf(dueDate: string, today: string, done: boolean) {
  const tomorrow = dayjs(today).add(1, 'day').format('YYYY-MM-DD');
  const text = dueDate === today ? '오늘' : dueDate === tomorrow ? '내일' : dateTitle(dueDate);
  if (done) return { text, color: 'text.secondary' };
  const color = dueDate < today ? 'error.main' : dueDate === today ? 'success.main' : dueDate === tomorrow ? 'warning.main' : 'text.secondary';
  return { text, color };
}

/** 우선순위 색의 둥근 체크. 마우스를 올리면 체크 표시가 미리 보인다. */
function Circle({ checked, tinted }: { checked?: boolean; tinted: boolean }) {
  return (
    <Box component="span" className="todo-circle" sx={{ width: 18, height: 18, borderRadius: '50%', border: '1.75px solid currentColor',
      display: 'grid', placeItems: 'center', transition: 'background-color .15s',
      bgcolor: checked ? 'currentColor' : tinted ? 'color-mix(in srgb, currentColor 12%, transparent)' : 'transparent' }}>
      <CheckRounded className="todo-tick" sx={{ fontSize: 13, opacity: checked ? 1 : 0, color: checked ? 'background.paper' : 'inherit' }} />
    </Box>
  );
}

const Meta = ({ color = 'text.secondary', children }: { color?: string; children: ReactNode }) => (
  <Typography component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.35, minWidth: 0, fontSize: '0.71rem',
    lineHeight: 1.5, color, '& svg': { fontSize: 12, flexShrink: 0 } }}>
    {children}
  </Typography>
);

export function TodoRow({ todo, today, parentTitle, listName, listColor, labels = [], description, progress, compact = false, indent = false, handle, onToggle, onOpen }: {
  todo: Todo;
  today: string;
  /** 날짜 보기의 하위 항목이 어느 일의 것인지 보여 준다. */
  parentTitle?: string;
  listName?: string;
  listColor?: string | null;
  labels?: string[];
  /** 전체 보기에서만 한 줄로 보여 준다. */
  description?: string | null;
  progress?: { done: number; total: number } | null;
  /** 높이가 정해진 위젯에서는 제목을 한 줄로 줄인다. */
  compact?: boolean;
  indent?: boolean;
  handle?: ReactNode;
  onToggle: (todo: Todo) => void;
  onOpen?: (todo: Todo) => void;
}) {
  const done = Boolean(todo.doneAt);
  const due = todo.dueDate ? dueOf(todo.dueDate, today, done) : null;
  const hasMeta = Boolean(todo.remindType || todo.repeatType || due || progress || labels.length || parentTitle || listName);
  return (
    <Box data-todo={todo.todoId} sx={{ display: 'flex', alignItems: 'flex-start', minWidth: 0, pl: indent ? 3.5 : 0,
      borderBottom: '1px solid', borderColor: 'divider', transition: 'background-color .15s', '&:hover': { bgcolor: 'action.hover' } }}>
      {handle ? <Box sx={{ pt: 0.75 }}>{handle}</Box> : null}
      <Checkbox size="small" checked={done} onChange={() => onToggle(todo)} icon={<Circle tinted={todo.priority < 4} />}
        checkedIcon={<Circle checked tinted={false} />} slotProps={{ input: { 'aria-label': `${todo.title} 완료` } }}
        sx={{ p: 0.75, mt: compact ? 0 : 0.25, color: PRIORITY_COLOR[todo.priority], '&.Mui-checked': { color: PRIORITY_COLOR[todo.priority] },
          '&:hover .todo-tick': { opacity: 1 } }} />
      <ButtonBase onClick={() => onOpen?.(todo)} disabled={!onOpen} sx={{ flex: 1, minWidth: 0, flexDirection: 'column', alignItems: 'stretch',
        gap: compact ? 0 : 0.25, py: compact ? 0.5 : 0.85, px: 0.5, textAlign: 'left', borderRadius: 1,
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' } }}>
        <Typography component="span" sx={{ fontSize: '0.84rem', lineHeight: 1.45, wordBreak: 'break-word', overflow: 'hidden',
          display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: compact ? 1 : 2,
          textDecoration: done ? 'line-through' : 'none', color: done ? 'text.secondary' : 'text.primary' }}>
          {todo.title}
        </Typography>
        {description ? <Typography noWrap component="span" sx={{ fontSize: '0.74rem', color: 'text.secondary' }}>{description}</Typography> : null}
        {hasMeta ? (
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.25, rowGap: 0.25, minWidth: 0 }}>
            {progress ? <Meta><AccountTreeOutlined />{`${progress.done}/${progress.total}`}</Meta> : null}
            {due ? <Meta color={due.color}><CalendarTodayOutlined />{due.text}</Meta> : null}
            {todo.remindType ? <Meta><NotificationsNoneRounded />{todo.remindType === 'DAY_BEFORE' ? `전날 ${todo.remindTime}` : todo.remindTime}</Meta> : null}
            {todo.repeatType ? <Meta><RepeatRounded />{REPEAT_LABEL[todo.repeatType]}</Meta> : null}
            {todo.showSchedule ? <Meta color="primary.main"><EventAvailableRounded titleAccess="일정에 표시됨" /></Meta> : null}
            {labels.map((label) => <Meta key={label}><LocalOfferOutlined />{label}</Meta>)}
            {parentTitle ? <Meta>{`↳ ${parentTitle}`}</Meta> : null}
            {listName ? (
              <Box component="span" sx={{ ml: 'auto', display: 'inline-flex', alignItems: 'center', gap: 0.5, minWidth: 0 }}>
                <Typography noWrap component="span" sx={{ fontSize: '0.71rem', color: 'text.secondary', maxWidth: 110 }}>{listName}</Typography>
                <TagRounded aria-hidden sx={{ fontSize: 13, color: listColor || 'text.disabled' }} />
              </Box>
            ) : null}
          </Box>
        ) : null}
      </ButtonBase>
    </Box>
  );
}
