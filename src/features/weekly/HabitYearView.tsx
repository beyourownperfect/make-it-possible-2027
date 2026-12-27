// A year of check-ins per habit: one square per week, grouped by month.
// The number is that week's check-ins, and a solid square means the goal was met.

import { useMemo } from 'react';
import type { MindMapNode, WeeklyHabit } from '../../domain/board';
import { checkInsIn, habitYearTotals, weeksOfYear } from '../../domain/habitYear';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Dark ink, unless the color is too deep for it. */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.21 * (r ?? 1) ** 2.2 + 0.72 * (g ?? 1) ** 2.2 + 0.07 * (b ?? 1) ** 2.2 < 0.2 ? '#ffffff' : '#231942';
}

interface HabitYearViewProps {
  year: number;
  habits: WeeklyHabit[];
  wordById: Map<string, MindMapNode>;
  accents: string[];
  currentWeekKey: string;
  onOpenWeek: (weekKey: string) => void;
}

export function HabitYearView({
  year,
  habits,
  wordById,
  accents,
  currentWeekKey,
  onOpenWeek,
}: HabitYearViewProps) {
  const months = useMemo(() => {
    const weeks = weeksOfYear(year);
    return MONTHS.map((name, month) => ({ name, weeks: weeks.filter((w) => w.month === month) }));
  }, [year]);

  if (habits.length === 0) {
    return (
      <p className="mt-4 px-4 py-6 text-center text-sm text-fg-muted rounded-xl border-2 border-dashed border-line-soft">
        No habits yet. Add one in the week view and its year will grow here.
      </p>
    );
  }

  return (
    <div className="pt-4 pr-1 pb-1.5">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {habits.map((habit, i) => {
          const word = habit.wordId ? wordById.get(habit.wordId) : undefined;
          const accent = word?.color ?? accents[i % accents.length] ?? '#46a87e';
          const totals = habitYearTotals(habit, year);
          return (
            <section
              key={habit.id}
              aria-label={`${habit.title || 'Untitled habit'} in ${year}`}
              className="rounded-xl border-2 border-line bg-paper text-fg shadow-hard-2 p-3 sm:p-3.5"
            >
              <h3 className="font-bold text-[15px] leading-snug break-words">
                {habit.title || 'Untitled habit'}
              </h3>
              <p className="font-stamp text-[11px] font-semibold text-fg-muted mt-0.5">
                {totals.checkIns} {totals.checkIns === 1 ? 'check-in' : 'check-ins'} · goal met in{' '}
                {totals.weeksMet} {totals.weeksMet === 1 ? 'week' : 'weeks'}
              </p>
              <div className="mt-3 grid grid-cols-12 gap-[3px] sm:gap-1">
                {months.map((month) => (
                  <div key={month.name} className="min-w-0 flex flex-col gap-[3px] sm:gap-1">
                    <span
                      aria-hidden="true"
                      className="font-stamp text-[11px] font-semibold leading-none text-center text-fg-muted pb-0.5"
                    >
                      {month.name.slice(0, 1)}
                    </span>
                    {month.weeks.map(({ key }) => {
                      const count = checkInsIn(habit, key);
                      const met = count >= habit.targetPerWeek;
                      const isFuture = key > currentWeekKey;
                      const fill = met ? 100 : 25 + Math.round((count / habit.targetPerWeek) * 35);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => onOpenWeek(key)}
                          aria-current={key === currentWeekKey ? 'date' : undefined}
                          aria-label={`${month.name}, week ${Number(key.slice(-2))}: ${count} of ${habit.targetPerWeek}`}
                          title={`Week ${Number(key.slice(-2))}: ${count} of ${habit.targetPerWeek}`}
                          style={
                            count > 0
                              ? {
                                  backgroundColor: `color-mix(in srgb, ${accent} ${fill}%, var(--paper))`,
                                  color: met ? inkOn(accent) : undefined,
                                }
                              : undefined
                          }
                          className={`w-full aspect-square rounded-[5px] border font-stamp text-[11px] font-semibold leading-none inline-flex items-center justify-center transition-transform hover:scale-110 ${
                            count > 0
                              ? 'border-line text-fg'
                              : isFuture
                                ? 'border-dashed border-line-soft'
                                : 'border-line-soft bg-well'
                          } ${key === currentWeekKey ? 'ring-2 ring-[#ffd166]' : ''}`}
                        >
                          {count > 0 ? count : ''}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] text-fg-muted">
        Each square is a week, and a solid one met its goal. Tap a square to open that week.
      </p>
    </div>
  );
}
