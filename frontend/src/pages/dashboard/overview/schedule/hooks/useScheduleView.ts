import { useState } from 'react';
import { dateKey } from '../data/scheduleDates';
import type { ScheduleScope } from '../types/schedule';

/** 보던 달·선택일·필터. 위젯이 다시 그려져도(화면 새로고침) 남도록 화면이 들고 있는다. */
export function useScheduleView() {
  const today = dateKey(new Date());
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [hidden, setHidden] = useState<(ScheduleScope | 'TODO')[]>([]);
  return { today, selected, setSelected, month, setMonth, hidden, setHidden };
}

export type ScheduleView = ReturnType<typeof useScheduleView>;
