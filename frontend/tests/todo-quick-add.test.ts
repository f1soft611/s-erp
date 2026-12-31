import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from '../src/pages/dashboard/overview/todo/data/quickAdd';

const TODAY = '2026-12-30'; // 수요일
const parse = (text: string, ignored: number[] = []) => parseQuickAdd(text, TODAY, new Set(ignored));

describe('quick add parser', () => {
  it('reads date, list, label and priority out of one line', () => {
    expect(parse('견적서 회신 내일 #영업 @전화 p1')).toMatchObject({
      title: '견적서 회신', dueDate: '2026-12-31', listName: '영업', labelNames: ['전화'], priority: 1,
    });
  });

  it.each([
    ['오늘', '2026-12-30'], ['모레', '2027-01-01'], ['3일 후', '2027-01-02'],
    ['수요일', '2026-12-30'], ['금요일', '2027-01-01'], ['다음주 금요일', '2027-01-08'],
    ['12/31', '2026-12-31'], ['1/5', '2027-01-05'], ['12월 29일', '2027-12-29'],
  ])('reads %s as %s', (word, date) => {
    expect(parse(`회의 ${word}`)).toMatchObject({ title: '회의', dueDate: date });
  });

  it('keeps the earlier date in the title when two are written', () => {
    expect(parse('회의 내일 모레')).toMatchObject({ title: '회의 내일', dueDate: '2027-01-01' });
  });

  it('leaves look-alikes in the title', () => {
    const text = '2/30 p5 # a@b.com 내일까지';
    expect(parse(text)).toMatchObject({ title: text, dueDate: null, listName: null, labelNames: [], priority: null, tokens: [] });
  });

  it('keeps a dismissed token as text', () => {
    expect(parse('회의 내일', [1])).toMatchObject({ title: '회의 내일', dueDate: null });
  });

  it('can end up without a title', () => {
    expect(parse('내일 p1').title).toBe('');
  });

  it('reports the recognised words with their word position', () => {
    expect(parse('보고 다음주 금요일 p2').tokens).toEqual([
      { index: 1, kind: 'date', text: '다음주 금요일' }, { index: 3, kind: 'priority', text: 'p2' },
    ]);
  });

  it.each([['매일', 'DAILY'], ['평일', 'WEEKDAY'], ['매주', 'WEEKLY'], ['매월', 'MONTHLY']])('reads %s as a repeat', (word, repeatType) => {
    expect(parse(`주간 보고 ${word}`)).toMatchObject({ title: '주간 보고', repeatType, dueDate: null });
  });

  it('reads the weekday or month day written after the repeat word', () => {
    expect(parse('회의 매주 금요일')).toMatchObject({ title: '회의', repeatType: 'WEEKLY', dueDate: '2027-01-01' });
    expect(parse('마감 매월 25일')).toMatchObject({ title: '마감', repeatType: 'MONTHLY', dueDate: '2027-01-25' });
    expect(parse('마감 매월 31일')).toMatchObject({ dueDate: '2026-12-31' });
    expect(parse('25일 마감')).toMatchObject({ title: '25일 마감', dueDate: null });
  });

  it('reads !14:00 as a reminder time and leaves other marks alone', () => {
    expect(parse('회신 내일 !14:00')).toMatchObject({ title: '회신', remindTime: '14:00' });
    expect(parse('회신 !9:05').remindTime).toBe('09:05');
    expect(parse('주의! !25:00 !3시')).toMatchObject({ title: '주의! !25:00 !3시', remindTime: null });
  });
});
