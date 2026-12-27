// Tactile, joyful, Word-linked Weekly Habit Tracker & Sunday Ritual Sheet!
// Redesigned to feel effortless to actually use every week:
// - Real short day + date tiles (MON 21 ... SUN 27) with TODAY highlighted in butter gold
// - One-click "Today ✓" button on every habit card
// - Link each habit to a Mind-Map Word (Health, Wealth, etc.) with matching color dot
// - Gentle weekly target (e.g. 4×/wk) — never punishing 7/7 perfectionism!

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { GrowingTitle } from '../../components/GrowingTitle';
import {
  type MindMapNode,
  type WeeklyHabit,
  type WeeklyReflection,
  TEXT_LIMITS,
  getIsoWeekKey,
  getWeekDates,
  makeId,
  shiftWeekKey,
} from '../../domain/board';
import { habitYearTotals, weekYear } from '../../domain/habitYear';
import { HabitYearView } from './HabitYearView';
import { useToday } from './useToday';
import { playPinPullOut, playSaveChime, playSoftTap, playStampThump } from '../../audio/foley';

const HABIT_ACCENTS = ['#46a87e', '#2d63e2', '#f05a3e', '#e09f1f'];

interface WeeklyDeskPanelProps {
  habits: WeeklyHabit[];
  words: MindMapNode[];
  reflections: Record<string, WeeklyReflection>;
  isNight?: boolean;
  /** Edits in a row with the same key undo as one step. */
  onChangeHabits: (next: WeeklyHabit[], coalesceKey?: string) => void;
  onLogHabitEvent: (summary: string, dedupeKey?: string) => void;
  onChangeReflection: (weekKey: string, next: WeeklyReflection) => void;
  onOpenGuide: () => void;
  onNotify: (msg: string) => void;
}

export function WeeklyDeskPanel({
  habits,
  words,
  reflections,
  isNight = false,
  onChangeHabits,
  onLogHabitEvent,
  onChangeReflection,
  onOpenGuide,
  onNotify,
}: WeeklyDeskPanelProps) {
  const [weekKey, setWeekKey] = useState<string>(() => getIsoWeekKey());
  const [showYear, setShowYear] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitWordId, setNewHabitWordId] = useState<string>('');
  const [newHabitTarget, setNewHabitTarget] = useState(4);

  const today = useToday();
  const currentWeekRef = useRef(weekKey);
  useEffect(() => {
    // When a new week starts in an open tab, move along unless another week is being viewed
    const nowKey = getIsoWeekKey();
    const previousKey = currentWeekRef.current;
    currentWeekRef.current = nowKey;
    setWeekKey((shown) => (shown === previousKey ? nowKey : shown));
  }, [today]);

  // `today` is a dependency so that the highlighted day moves on at midnight
  const weekDates = useMemo(() => getWeekDates(weekKey), [weekKey, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const todayIdx = weekDates.findIndex((d) => d.isToday);
  const isThisWeek = todayIdx >= 0;
  const wordById = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const reflection = reflections[weekKey] ?? { focus: '', win: '' };

  const totalTarget = habits.reduce((s, h) => s + (h.targetPerWeek ?? 4), 0);
  const totalDone = habits.reduce((s, h) => {
    const arr = h.weeks[weekKey] ?? [false, false, false, false, false, false, false];
    return s + arr.filter(Boolean).length;
  }, 0);
  const year = weekYear(weekKey);
  const yearDone = habits.reduce((s, h) => s + habitYearTotals(h, year).checkIns, 0);
  const move = (direction: 1 | -1) => {
    playSoftTap();
    if (!showYear) return setWeekKey((w) => shiftWeekKey(w, direction));
    // Going back to this year returns to this week
    const nowKey = getIsoWeekKey();
    const next = year + direction;
    setWeekKey(weekYear(nowKey) === next ? nowKey : `${next}-W01`);
  };
  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalDone / totalTarget) * 100)) : 0;

  const toggleDot = (habitId: string, dayIdx: number) => {
    const habit = habits.find((h) => h.id === habitId);
    if (!habit) return;
    const cur = habit.weeks[weekKey] ?? [false, false, false, false, false, false, false];
    const updated = cur.map((v, i) => (i === dayIdx ? !v : v));
    const wasDone = updated[dayIdx];
    const nextCount = updated.filter(Boolean).length;

    if (wasDone) {
      if (nextCount === (habit.targetPerWeek ?? 4)) playSaveChime();
      else playStampThump(0.2 + dayIdx * 0.1);
    } else {
      playSoftTap();
    }

    onChangeHabits(
      habits.map((h) => (h.id === habitId ? { ...h, weeks: { ...h.weeks, [weekKey]: updated } } : h)),
    );
    const dayLabel = weekDates[dayIdx]?.label ?? 'day';
    onLogHabitEvent(
      `${wasDone ? 'Checked off' : 'Unchecked'} "${habit.title}" (${weekKey} ${dayLabel}) — ${nextCount}/${habit.targetPerWeek ?? 4} this week`,
      `habit:${habitId}:${weekKey}:${dayIdx}`,
    );
  };

  const addHabit = () => {
    const title = newHabitTitle.trim();
    if (!title) return;
    playStampThump();
    onChangeHabits([
      ...habits,
      {
        id: makeId('habit'),
        title,
        cue: '',
        wordId: newHabitWordId || null,
        targetPerWeek: newHabitTarget,
        weeks: {},
      },
    ]);
    onLogHabitEvent(`Added weekly habit "${title}" (${newHabitTarget}×/week)`);
    setNewHabitTitle('');
    setNewHabitWordId('');
  };

  const removeHabit = (habit: WeeklyHabit) => {
    playPinPullOut();
    onChangeHabits(habits.filter((h) => h.id !== habit.id));
    onLogHabitEvent(`Removed weekly habit "${habit.title}"`);
    onNotify(`Removed "${habit.title}". Press Ctrl/Cmd+Z to undo.`);
  };

  return (
    <section className="px-3 sm:px-6 pt-4 sm:pt-6 pb-2" style={{ background: 'var(--surface-backdrop)' }}>
      <div
        className={`weekly-spine mx-auto max-w-[1600px] rounded-2xl border-[2.5px] p-3.5 sm:p-5 transition-colors duration-300 ${
          isNight
            ? 'bg-[#211c39] text-[#faf6ed] border-[#ffd166]/45 shadow-[5px_5px_0_#0b0814]'
            : 'bg-[#faf7f0] text-[#231942] border-[#231942] shadow-hard-5'
        }`}
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-stamp text-[11px] font-semibold uppercase tracking-[0.1em] px-2 py-0.5 rounded-sm bg-coral-deep text-white">
              Spread 02 · Weekly
            </span>
            <h2 className="font-editorial text-2xl sm:text-[28px] font-bold leading-none tracking-[-0.01em]">
              Sunday Ritual Sheet
            </h2>
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                onOpenGuide();
              }}
              aria-label="How to use this weekly page"
              title="How to use this weekly page"
              className={`w-8 h-8 rounded-full border-2 inline-flex items-center justify-center transition-colors ${
                isNight
                  ? 'bg-[#2f284e] hover:bg-[#3c3362] border-[#ffd166]/60 text-[#ffd166]'
                  : 'bg-[#d7ecfa] hover:bg-[#b8ddf7] border-[#231942] text-[#231942]'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:shrink-0">
            <div
              className={`inline-flex items-center gap-1 rounded-lg border-2 px-1 ${
                isNight
                  ? 'border-[#ffd166]/50 bg-[#19152c] text-[#faf6ed]'
                  : 'border-[#231942] bg-white text-[#231942]'
              }`}
            >
              <button
                type="button"
                aria-label={showYear ? 'Previous year' : 'Previous week'}
                onClick={() => move(-1)}
                className="w-8 h-9 rounded-md hover:bg-wash transition-colors inline-flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span title={showYear ? undefined : weekKey} className="font-stamp text-xs font-semibold px-1.5 min-w-[6.5rem] text-center whitespace-nowrap">
                {showYear
                  ? year
                  : isThisWeek
                    ? `Week ${Number(weekKey.slice(-2))} · now`
                    : `Week ${Number(weekKey.slice(-2))}, ${weekKey.slice(0, 4)}`}
              </span>
              <button
                type="button"
                aria-label={showYear ? 'Next year' : 'Next week'}
                onClick={() => move(1)}
                className="w-8 h-9 rounded-md hover:bg-wash transition-colors inline-flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <span className="font-stamp text-xs font-semibold px-2.5 min-h-[40px] inline-flex items-center whitespace-nowrap rounded-lg bg-[#46a87e] text-[#14201b] border-2 border-[#231942]">
              {showYear
                ? `${yearDone} ${yearDone === 1 ? 'check-in' : 'check-ins'}`
                : `${totalDone} of ${totalTarget} check-ins`}
            </span>

            <button
              type="button"
              onClick={() => {
                playSoftTap();
                setShowYear((v) => !v);
                setCollapsed(false);
              }}
              className={`min-h-[40px] px-3 rounded-lg border-2 text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                isNight
                  ? 'border-[#ffd166]/50 bg-[#19152c] text-[#faf6ed] hover:bg-[#2f284e]'
                  : 'border-[#231942] bg-white text-[#231942] hover:bg-[#fff3cf]'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{showYear ? 'Week view' : 'Year view'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playSoftTap();
                setCollapsed((v) => !v);
              }}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand weekly check-in' : 'Collapse weekly check-in'}
              className="min-h-[40px] px-2.5 rounded-lg border-2 border-[#231942] ml-auto sm:ml-0 bg-[#ffd166] hover:bg-[#ffdc85] text-[#231942] text-xs font-bold inline-flex items-center gap-1"
            >
              {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{collapsed ? 'Open' : 'Hide'}</span>
            </button>
          </div>
        </div>

        {/* Weekly Target Progress Bar */}
        <div
          hidden={showYear}
          className={`mt-4 h-2.5 w-full rounded-full border-[1.5px] overflow-hidden ${
            isNight ? 'bg-[#19152c] border-[#ffd166]/45' : 'bg-[#ede8dc] border-[#231942]'
          }`}
        >
          <motion.div
            className="h-full bg-[#46a87e]"
            animate={{ width: `${overallPct}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          />
        </div>

        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              {/* Bottom/right padding keeps the hard shadows clear of the collapse clip */}
              {showYear ? (
                <HabitYearView
                  year={year}
                  habits={habits}
                  wordById={wordById}
                  accents={HABIT_ACCENTS}
                  currentWeekKey={getIsoWeekKey()}
                  onOpenWeek={(key) => {
                    playSoftTap();
                    setWeekKey(key);
                    setShowYear(false);
                  }}
                />
              ) : (
                <div className="pt-4 pr-1 pb-1.5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
                  {/* Tactile Habit Cards */}
                  <div className="lg:col-span-8 space-y-3.5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {habits.map((h, hIdx) => {
                        const arr = h.weeks[weekKey] ?? [false, false, false, false, false, false, false];
                        const doneCount = arr.filter(Boolean).length;
                        const target = h.targetPerWeek ?? 4;
                        const hitGoal = doneCount >= target;
                        const linkedWord = h.wordId ? wordById.get(h.wordId) : undefined;
                        const accent = linkedWord?.color ?? HABIT_ACCENTS[hIdx % HABIT_ACCENTS.length] ?? '#46a87e';
                        const todayDone = isThisWeek ? Boolean(arr[todayIdx]) : false;

                        return (
                          <div
                            key={h.id}
                            className={`rounded-xl border-2 p-3 sm:p-3.5 flex flex-col justify-between gap-3 transition-colors md:last:odd:col-span-2 ${
                              hitGoal
                                ? isNight
                                  ? 'bg-[#1e3a32] text-[#faf6ed] border-[#73d4a9] shadow-[3px_3px_0_#0b0814]'
                                  : 'bg-[#ebf6ef] text-[#231942] border-[#231942] shadow-[3px_3px_0_#231942]'
                                : isNight
                                  ? 'bg-[#2a2446] text-[#faf6ed] border-[#ffd166]/40 shadow-[2px_2px_0_#0b0814]'
                                  : 'bg-white text-[#231942] border-[#231942] shadow-[2px_2px_0_#231942]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-col items-start gap-1">
                                  <GrowingTitle
                                    value={h.title}
                                    onChange={(title) =>
                                      onChangeHabits(
                                        habits.map((x) => (x.id === h.id ? { ...x, title } : x)),
                                        `habit-title:${h.id}`,
                                      )
                                    }
                                    maxLength={TEXT_LIMITS.habitTitle}
                                    label={`Habit title ${h.title}`}
                                    className={`quiet-input w-full font-bold text-[15px] leading-snug ${
                                      isNight ? 'text-[#faf6ed]' : 'text-[#231942]'
                                    }`}
                                  />
                                  {linkedWord && (
                                    <span
                                      className="order-last font-stamp text-[10px] font-semibold px-2 py-0.5 rounded-full border border-[#231942] text-[#231942]"
                                      style={{ backgroundColor: linkedWord.color }}
                                    >
                                      {linkedWord.text}
                                    </span>
                                  )}
                                </div>
                                <div
                                  id={`habit-count-${h.id}`}
                                  className={`text-[11px] font-stamp font-semibold mt-0.5 ${
                                    isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
                                  }`}
                                >
                                  {doneCount} of {target} this week{hitGoal ? ', goal met\u00a0★' : ''}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {isThisWeek && (
                                  <button
                                    type="button"
                                    onClick={() => toggleDot(h.id, todayIdx)}
                                    aria-pressed={todayDone}
                                    aria-describedby={`habit-count-${h.id}`}
                                    className={`min-h-[36px] px-3.5 rounded-full text-xs font-bold border-2 border-[#231942] inline-flex items-center gap-1 transition-transform active:scale-95 ${
                                      todayDone
                                        ? 'bg-[#46a87e] text-[#14201b]'
                                        : 'bg-[#ffd166] text-[#231942] hover:bg-[#ffdc85]'
                                    }`}
                                  >
                                    {todayDone && <Check className="w-3 h-3" />}
                                    <span>{todayDone ? 'Done' : 'Today'}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => removeHabit(h)}
                                  aria-label={`Remove habit ${h.title}`}
                                  className="w-9 h-9 rounded-md text-fg-muted hover:text-danger hover:bg-wash transition-colors inline-flex items-center justify-center"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Actual Day + Date Stamp Strip */}
                            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                              {weekDates.map((d, idx) => {
                                const done = arr[idx] ?? false;
                                return (
                                  <button
                                    key={`${h.id}_${idx}`}
                                    type="button"
                                    onClick={() => toggleDot(h.id, idx)}
                                    aria-pressed={done}
                                    aria-label={`${h.title} ${d.label} ${d.dayNum}`}
                                    aria-current={d.isToday ? 'date' : undefined}
                                    style={done ? { backgroundColor: accent } : undefined}
                                    className={`rounded-lg min-h-[44px] border-[1.5px] flex flex-col items-center justify-center gap-0.5 transition-[transform,background-color,box-shadow] duration-150 active:scale-95 ${
                                      done
                                        ? 'text-[#231942] border-[#231942] font-bold shadow-hard-2'
                                        : d.isToday
                                          ? 'bg-well-tint text-fg border-[#ffd166] ring-2 ring-[#ffd166]'
                                          : 'bg-paper text-fg-muted border-line hover:bg-wash'
                                    }`}
                                  >
                                    <span className="text-[11px] font-semibold leading-none">
                                      {d.label.slice(0, 1)}
                                    </span>
                                    <span className="font-stamp text-xs leading-none">
                                      {done ? '✓' : d.dayNum}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Quick Add Habit Bar */}
                    <div
                      className={`rounded-xl border-2 border-dashed p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 ${
                        isNight
                          ? 'bg-[#19152c] border-[#ffd166]/35 text-[#faf6ed]'
                          : 'bg-[#f2ede0] border-[#231942]/45 text-[#231942]'
                      }`}
                    >
                      <input
                        type="text"
                        value={newHabitTitle}
                        onChange={(e) => setNewHabitTitle(e.target.value)}
                        maxLength={TEXT_LIMITS.habitTitle}
                        aria-label="New habit"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addHabit();
                          }
                        }}
                        placeholder="New gentle habit, e.g. walk 20 mins"
                        className="w-full sm:w-auto sm:flex-1 sm:min-w-[160px] rounded-lg bg-paper text-fg border-2 border-line px-3 min-h-[40px] text-[13px] font-medium field"
                      />
                      {words.length > 0 && (
                        <select
                          value={newHabitWordId}
                          onChange={(e) => setNewHabitWordId(e.target.value)}
                          aria-label="Link habit to mind-map word"
                          className="field flex-1 sm:flex-none min-h-[40px] rounded-lg bg-paper text-fg border-2 border-line px-2 text-xs font-bold"
                        >
                          <option value="">No word</option>
                          {words.map((w) => (
                            <option key={w.id} value={w.id}>
                              #{w.text}
                            </option>
                          ))}
                        </select>
                      )}
                      <select
                        value={newHabitTarget}
                        onChange={(e) => setNewHabitTarget(Number(e.target.value))}
                        aria-label="Weekly target days"
                        className="field flex-1 sm:flex-none min-h-[40px] rounded-lg bg-paper text-fg border-2 border-line px-2 text-xs font-stamp font-bold"
                      >
                        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                          <option key={n} value={n}>
                            {n}×/wk
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={addHabit}
                        className="min-h-[40px] px-4 rounded-lg bg-solid text-solid-fg text-xs font-bold inline-flex items-center gap-1 hover:bg-solid-hover transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {/* Butter-Yellow Two-Line Reflection Card */}
                  <div className="lg:col-span-4 rounded-xl bg-[#ffd166] text-[#231942] border-2 border-[#231942] shadow-hard-3 p-4 sm:p-5 flex flex-col gap-4 lg:self-start">
                    <div className="flex items-center justify-between pb-1.5 border-b border-[#231942]/20">
                      <span className="font-editorial text-lg font-bold leading-tight">
                        Two-line reflection
                      </span>
                      <span className="text-xs font-bold">✦</span>
                    </div>

                    <label className="block">
                      <span className="text-[13px] font-bold">
                        One focus this week
                      </span>
                      <input
                        type="text"
                        value={reflection.focus}
                        maxLength={TEXT_LIMITS.reflection}
                        onChange={(e) =>
                          onChangeReflection(weekKey, { ...reflection, focus: e.target.value })
                        }
                        placeholder="Keep it small and doable…"
                        className="mt-1 w-full rounded-lg bg-white border-2 border-[#231942] text-[#231942] px-3 py-2.5 text-sm font-medium placeholder:text-[#6f668b] field field-on-butter"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[13px] font-bold">
                        One small win to remember
                      </span>
                      <input
                        type="text"
                        value={reflection.win}
                        maxLength={TEXT_LIMITS.reflection}
                        onChange={(e) =>
                          onChangeReflection(weekKey, { ...reflection, win: e.target.value })
                        }
                        placeholder="Anything that made you smile…"
                        className="mt-1 w-full rounded-lg bg-white border-2 border-[#231942] text-[#231942] px-3 py-2.5 text-sm font-medium placeholder:text-[#6f668b] field field-on-butter"
                      />
                    </label>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
