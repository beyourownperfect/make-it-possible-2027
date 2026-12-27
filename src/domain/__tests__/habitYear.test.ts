import { describe, expect, it } from 'vitest';
import type { WeeklyHabit } from '../board';
import { habitYearTotals, weeksOfYear } from '../habitYear';

describe('habit year', () => {
  it('lists every week of a year under one month', () => {
    const weeks = weeksOfYear(2027);
    expect(weeks).toHaveLength(52);
    expect(weeks[0]).toEqual({ key: '2027-W01', month: 0 });
    expect(weeks[51]).toEqual({ key: '2027-W52', month: 11 });
    expect(new Set(weeks.map((w) => w.month)).size).toBe(12);
    expect(weeksOfYear(2026)).toHaveLength(53);
  });

  it('adds up one year at a time', () => {
    const week = (n: number) => Array.from({ length: 7 }, (_, i) => i < n);
    const habit: WeeklyHabit = {
      id: 'h',
      title: 'Walk',
      cue: '',
      wordId: null,
      targetPerWeek: 3,
      weeks: { '2026-W53': week(7), '2027-W01': week(3), '2027-W02': week(1), '2027-W30': week(5) },
    };
    expect(habitYearTotals(habit, 2027)).toEqual({ checkIns: 9, weeksMet: 2 });
  });
});
