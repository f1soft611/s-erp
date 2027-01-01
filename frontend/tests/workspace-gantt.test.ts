import { describe, expect, it } from 'vitest';
import { defaultGanttStart, ganttBar, ganttDays } from '../src/pages/groupware/community/workspace/data/roomGantt';

const item = (startDate: string | null, endDate: string | null, progress: string | null = null) => ({
  postId: '1', title: 't', columnId: null, startDate, endDate, progress,
  assigneeName: null, assigneePosition: null, assigneeImage: null,
});

describe('간트 막대 위치', () => {
  it('지난주 월요일부터 시작하고 요일을 붙인다', () => {
    expect(defaultGanttStart(new Date(2027, 0, 1))).toBe('2026-12-21');
    expect(ganttDays('2026-12-26', 2).map((day) => [day.weekday, day.weekend])).toEqual([['토', 'sat'], ['일', 'sun']]);
  });

  it('보이는 기간 밖은 잘라 그리고, 진행률은 전체 기간 기준이다', () => {
    const bar = ganttBar(item('2026-12-30', '2027-01-08', '50'), '2027-01-01');
    expect(bar).toMatchObject({ left: 0, span: 8, cutLeft: true, cutRight: false, progress: 50 });
    expect(bar?.filled).toBeCloseTo(3 / 8);
  });

  it('날짜가 하나면 하루, 거꾸로면 이른 날부터다. 기간 밖이면 그리지 않는다', () => {
    expect(ganttBar(item('2027-01-03', null), '2027-01-01')).toMatchObject({ left: 2, span: 1 });
    expect(ganttBar(item('2027-01-05', '2027-01-03'), '2027-01-01')).toMatchObject({ left: 2, span: 3 });
    expect(ganttBar(item('2026-11-01', '2026-11-02'), '2027-01-01')).toBeNull();
    expect(ganttBar(item(null, null), '2027-01-01')).toBeNull();
  });
});
