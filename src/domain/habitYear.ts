// Lays a year of weekly check-ins out by month, for the Weekly page's year view.

import { type WeeklyHabit, shiftWeekKey } from './board';

export interface YearWeek {
  key: string;
  /** 0 to 11. A week belongs to the month its Thursday falls in, like ISO weeks belong to years. */
  month: number;
}

const DAY_MS = 86_400_000;

export function weekYear(weekKey: string): number {
  return Number(weekKey.slice(0, 4));
}

function thursdayOf(weekKey: string): Date {
  const jan4 = Date.UTC(weekYear(weekKey), 0, 4);
  const weekday = new Date(jan4).getUTCDay() || 7;
  return new Date(jan4 + (4 - weekday + (Number(weekKey.slice(-2)) - 1) * 7) * DAY_MS);
}

/** Every week of a year, 52 or 53 of them. */
export function weeksOfYear(year: number): YearWeek[] {
  const weeks: YearWeek[] = [];
  for (let key = `${year}-W01`; weekYear(key) === year; key = shiftWeekKey(key, 1)) {
    weeks.push({ key, month: thursdayOf(key).getUTCMonth() });
  }
  return weeks;
}

export function checkInsIn(habit: WeeklyHabit, weekKey: string): number {
  return habit.weeks[weekKey]?.filter(Boolean).length ?? 0;
}

export interface HabitYearTotals {
  checkIns: number;
  weeksMet: number;
}

export function habitYearTotals(habit: WeeklyHabit, year: number): HabitYearTotals {
  const counts = Object.keys(habit.weeks)
    .filter((key) => weekYear(key) === year)
    .map((key) => checkInsIn(habit, key));
  return {
    checkIns: counts.reduce((sum, n) => sum + n, 0),
    weeksMet: counts.filter((n) => n >= habit.targetPerWeek).length,
  };
}
