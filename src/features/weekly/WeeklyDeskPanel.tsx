// Tactile, joyful, Word-linked Weekly Habit Tracker & Sunday Ritual Sheet!
// Redesigned to feel effortless to actually use every week:
// - Real short day + date tiles (MON 21 ... SUN 27) with TODAY highlighted in butter gold
// - One-click "Today ✓" button on every habit card
// - Link each habit to a Mind-Map Word (Health, Wealth, etc.) with matching color dot
// - Gentle weekly target (e.g. 4×/wk) — never punishing 7/7 perfectionism!

import { useMemo, useState } from 'react';
import {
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
import {
  type MindMapNode,
  type WeeklyHabit,
  type WeeklyReflection,
  getIsoWeekKey,
  getWeekDates,
  makeId,
  shiftWeekKey,
} from '../../domain/board';
import { playPinPullOut, playSaveChime, playSoftTap, playStampThump } from '../../audio/foley';

const HABIT_ACCENTS = ['#46a87e', '#2d63e2', '#f05a3e', '#e09f1f'];

interface WeeklyDeskPanelProps {
  habits: WeeklyHabit[];
  words: MindMapNode[];
  reflections: Record<string, WeeklyReflection>;
  isNight?: boolean;
  onChangeHabits: (next: WeeklyHabit[]) => void;
  onLogHabitEvent: (summary: string, dedupeKey?: string) => void;
  onChangeReflection: (weekKey: string, next: WeeklyReflection) => void;
  onOpenGuide: () => void;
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
}: WeeklyDeskPanelProps) {
  const [weekKey, setWeekKey] = useState<string>(() => getIsoWeekKey());
  const [collapsed, setCollapsed] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitWordId, setNewHabitWordId] = useState<string>('');
  const [newHabitTarget, setNewHabitTarget] = useState(4);

  const weekDates = useMemo(() => getWeekDates(weekKey), [weekKey]);
  const todayIdx = weekDates.findIndex((d) => d.isToday);
  const isThisWeek = todayIdx >= 0;
  const wordById = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);
  const reflection = reflections[weekKey] ?? { focus: '', win: '' };

  const totalTarget = habits.reduce((s, h) => s + (h.targetPerWeek ?? 4), 0);
  const totalDone = habits.reduce((s, h) => {
    const arr = h.weeks[weekKey] ?? [false, false, false, false, false, false, false];
    return s + arr.filter(Boolean).length;
  }, 0);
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
  };

  return (
    <section className="px-3 sm:px-6 pt-3 sm:pt-4 pb-1" style={{ background: 'var(--surface-backdrop)' }}>
      <div
        className={`weekly-spine mx-auto max-w-[1600px] rounded-2xl border-[2.5px] p-4 transition-colors duration-300 ${
          isNight
            ? 'bg-[#211c39] text-[#faf6ed] border-[#ffd166]/45 shadow-[5px_5px_0_#0b0814]'
            : 'bg-[#faf7f0] text-[#231942] border-[#231942] shadow-[5px_5px_0_#231942]'
        }`}
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-stamp text-[10px] font-bold uppercase tracking-[0.2em] px-2 py-0.5 rounded-sm bg-[#f05a3e] text-white">
              Spread 02 · Weekly
            </span>
            <h2 className="font-editorial text-xl sm:text-2xl font-bold leading-none">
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className={`inline-flex items-center gap-1 rounded-lg border-2 px-1 ${
                isNight
                  ? 'border-[#ffd166]/50 bg-[#19152c] text-[#faf6ed]'
                  : 'border-[#231942] bg-white text-[#231942]'
              }`}
            >
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => {
                  playSoftTap();
                  setWeekKey((w) => shiftWeekKey(w, -1));
                }}
                className="w-8 h-8 rounded hover:bg-[#ffd166] inline-flex items-center justify-center"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-stamp text-xs font-bold px-1.5">
                {weekKey}
                {isThisWeek ? ' · now' : ''}
              </span>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => {
                  playSoftTap();
                  setWeekKey((w) => shiftWeekKey(w, 1));
                }}
                className="w-8 h-8 rounded hover:bg-[#ffd166] inline-flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <span className="font-stamp text-xs font-bold px-2.5 py-1.5 rounded-lg bg-[#46a87e] text-[#14201b] border-2 border-[#231942]">
              {totalDone} / {totalTarget} target ({overallPct}%)
            </span>

            <button
              type="button"
              onClick={() => {
                playSoftTap();
                setCollapsed((v) => !v);
              }}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand weekly check-in' : 'Collapse weekly check-in'}
              className="min-h-[36px] px-2.5 rounded-lg border-2 border-[#231942] bg-[#ffd166] hover:bg-[#ffdc85] text-[#231942] text-xs font-bold inline-flex items-center gap-1"
            >
              {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
              <span>{collapsed ? 'Open' : 'Hide'}</span>
            </button>
          </div>
        </div>

        {/* Weekly Target Progress Bar */}
        <div
          className={`mt-3 h-2.5 w-full rounded-full border-[1.5px] overflow-hidden ${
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
              <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Tactile Habit Cards */}
                <div className="lg:col-span-8 space-y-2.5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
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
                          className={`rounded-xl border-2 p-3 flex flex-col gap-2.5 transition-colors ${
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
                              <div className="flex flex-wrap items-center gap-1.5">
                                <input
                                  type="text"
                                  value={h.title}
                                  onChange={(e) =>
                                    onChangeHabits(
                                      habits.map((x) =>
                                        x.id === h.id ? { ...x, title: e.target.value } : x,
                                      ),
                                    )
                                  }
                                  aria-label={`Habit title ${h.title}`}
                                  className={`bg-transparent font-bold text-sm focus:outline-none min-w-0 max-w-full ${
                                    isNight ? 'text-[#faf6ed]' : 'text-[#231942]'
                                  }`}
                                />
                                {linkedWord && (
                                  <span
                                    className="font-stamp text-[9px] font-bold px-1.5 py-0.5 rounded-full border border-[#231942] text-[#231942]"
                                    style={{ backgroundColor: linkedWord.color }}
                                  >
                                    {linkedWord.text}
                                  </span>
                                )}
                              </div>
                              <div
                                className={`text-[11px] font-stamp font-semibold mt-0.5 ${
                                  isNight ? 'text-[#c8c0dc]' : 'text-[#5a5075]'
                                }`}
                              >
                                {doneCount}/{target} this week{hitGoal ? ' · Goal met ★' : ''}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {isThisWeek && (
                                <button
                                  type="button"
                                  onClick={() => toggleDot(h.id, todayIdx)}
                                  className={`min-h-[30px] px-2.5 rounded-full text-[10px] font-stamp font-bold border-2 border-[#231942] inline-flex items-center gap-1 transition-transform active:scale-95 ${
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
                                className="w-7 h-7 rounded-md text-[#5a5075] hover:text-[#f05a3e] hover:bg-[#f05a3e]/10 inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Actual Day + Date Stamp Strip */}
                          <div className="grid grid-cols-7 gap-1">
                            {weekDates.map((d, idx) => {
                              const done = arr[idx] ?? false;
                              return (
                                <button
                                  key={`${h.id}_${idx}`}
                                  type="button"
                                  onClick={() => toggleDot(h.id, idx)}
                                  aria-pressed={done}
                                  aria-label={`${h.title} ${d.label}`}
                                  style={done ? { backgroundColor: accent } : undefined}
                                  className={`rounded-lg py-1 border-[1.8px] border-[#231942] flex flex-col items-center justify-center transition-transform ${
                                    done
                                      ? 'text-[#231942] font-bold scale-[1.03] shadow-[1.5px_1.5px_0_#231942]'
                                      : d.isToday
                                        ? 'bg-[#fff6d9] text-[#231942] ring-2 ring-[#ffd166]'
                                        : 'bg-white text-[#5a5075] hover:bg-[#ffd166]/40'
                                  }`}
                                >
                                  <span className="font-stamp text-[9px] font-bold leading-none">
                                    {d.label.slice(0, 1)}
                                  </span>
                                  <span className="font-stamp text-[10px] leading-tight mt-0.5">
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
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addHabit();
                        }
                      }}
                      placeholder="+ New gentle habit (e.g. Walk 20 mins)"
                      className="flex-1 min-w-[160px] rounded-lg bg-white text-[#231942] border-2 border-[#231942]/50 px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-[#231942]"
                    />
                    {words.length > 0 && (
                      <select
                        value={newHabitWordId}
                        onChange={(e) => setNewHabitWordId(e.target.value)}
                        aria-label="Link habit to mind-map word"
                        className="min-h-[34px] rounded-lg bg-white text-[#231942] border-2 border-[#231942]/50 px-2 text-xs font-bold"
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
                      className="min-h-[34px] rounded-lg bg-white text-[#231942] border-2 border-[#231942]/50 px-2 text-xs font-stamp font-bold"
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
                      className="min-h-[34px] px-3.5 rounded-lg bg-[#231942] text-[#ffd166] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#382964]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {/* Butter-Yellow Two-Line Reflection Card */}
                <div className="lg:col-span-4 rounded-xl bg-[#ffd166] text-[#231942] border-2 border-[#231942] shadow-[3px_3px_0_#231942] p-4 flex flex-col justify-between gap-3">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[#231942]/20">
                    <span className="font-stamp text-[10px] font-bold uppercase tracking-[0.18em]">
                      Two-Line Reflection
                    </span>
                    <span className="text-xs font-bold">✦</span>
                  </div>

                  <label className="block">
                    <span className="font-stamp text-[10px] font-bold uppercase tracking-wider">
                      One focus this week
                    </span>
                    <input
                      type="text"
                      value={reflection.focus}
                      onChange={(e) =>
                        onChangeReflection(weekKey, { ...reflection, focus: e.target.value })
                      }
                      placeholder="Keep it small and doable…"
                      className="mt-1 w-full rounded-lg bg-white border-2 border-[#231942] px-3 py-2 text-sm font-medium placeholder:text-[#7e7599] focus:outline-none focus:ring-2 focus:ring-[#2d63e2]"
                    />
                  </label>

                  <label className="block">
                    <span className="font-stamp text-[10px] font-bold uppercase tracking-wider">
                      One small win to remember
                    </span>
                    <input
                      type="text"
                      value={reflection.win}
                      onChange={(e) =>
                        onChangeReflection(weekKey, { ...reflection, win: e.target.value })
                      }
                      placeholder="Anything that made you smile…"
                      className="mt-1 w-full rounded-lg bg-white border-2 border-[#231942] px-3 py-2 text-sm font-medium placeholder:text-[#7e7599] focus:outline-none focus:ring-2 focus:ring-[#f05a3e]"
                    />
                  </label>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
