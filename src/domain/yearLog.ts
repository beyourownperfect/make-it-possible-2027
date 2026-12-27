// Pure deterministic Markdown chronicle generator for YEAR_LOG_2027.md.
// Zero AI required while using the app — captures every goal, mind-map word, relationship link,
// journaling reflection, weekly habit check-in, and timestamped activity event so it can be copied
// straight into any AI at the end of 2027 for a rich year-in-review summary.
// PRIVACY GUARANTEE: never includes the sealed Time Capsule letter body!

import {
  type ActivityArea,
  type ActivityEvent,
  type BoardState,
  TEXT_LIMITS,
  makeId,
} from './board';
import { countMissedTiles, countStampedTiles, getTileStatus, goalName, isBlankTile } from './bingo';

// Room for a full year of daily check-ins.
export const MAX_LOG_EVENTS = 3000;

export function appendActivityEvent(
  events: ActivityEvent[],
  area: ActivityArea,
  rawSummary: string,
  dedupeKey?: string,
  windowMs = 45_000,
): ActivityEvent[] {
  // Anything longer would fail validation on the next load and drop out of the log.
  const summary = rawSummary.slice(0, TEXT_LIMITS.activitySummary);
  const now = new Date();
  const iso = now.toISOString();

  if (dedupeKey && events.length > 0) {
    const latest = events[0];
    if (
      latest &&
      latest.dedupeKey === dedupeKey &&
      now.getTime() - new Date(latest.timestamp).getTime() <= windowMs
    ) {
      return [{ ...latest, timestamp: iso, summary }, ...events.slice(1)];
    }
  }

  const next: ActivityEvent = {
    id: makeId('evt'),
    timestamp: iso,
    area,
    summary,
    dedupeKey,
  };
  return [next, ...events].slice(0, MAX_LOG_EVENTS);
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

export function generateYearLogMarkdown(board: BoardState, events: ActivityEvent[]): string {
  const lines: string[] = [];
  const root = board.mindMap.nodes.find((n) => n.kind === 'root');
  const words = board.mindMap.nodes.filter((n) => n.kind === 'category');
  const notes = board.mindMap.nodes.filter((n) => n.kind === 'note');
  const wordById = new Map(words.map((w) => [w.id, w]));
  const nodeById = new Map(board.mindMap.nodes.map((n) => [n.id, n]));

  const doneCount = countStampedTiles(board.bingo.tiles);
  const missedCount = countMissedTiles(board.bingo.tiles);
  const openCount = board.bingo.tiles.filter((t) => !isBlankTile(t)).length - doneCount - missedCount;
  const journalCount = board.bingo.tiles.filter((t) => Boolean(t.completionJournal?.entry.trim())).length;

  lines.push(`# ${board.title} — ${board.year} Year Log`);
  lines.push('');
  lines.push(`> Auto-generated local Markdown snapshot · Updated: ${fmtDate(board.updatedAt)}`);
  lines.push(
    `> Summary: **${doneCount}** Done · **${missedCount}** Did Not Do · **${openCount}** Open (${board.bingo.size}×${board.bingo.size}) · **${words.length}** Mind-Map Words · **${notes.length}** Notes · **${journalCount}** Journal Reflections · **${board.weeklyHabits.length}** Weekly Habits`,
  );
  lines.push('');

  // 1. Mind Map & Words
  lines.push('## 1. Mind Map & Core Words');
  lines.push('');
  lines.push(`- **Center Anchor:** ${root?.text ?? 'Vision Board 2027'}`);
  if (words.length === 0) {
    lines.push('- *(No life-area words added yet — add Health, Wealth, Relationship, Creativity on the Weekly tab.)*');
  } else {
    for (const w of words) {
      const linkedGoals = board.bingo.tiles.filter((t) => t.wordIds.includes(w.id));
      const attachedNotes = notes.filter((n) => n.parentId === w.id);
      const emphasis =
        w.scale >= 1.35 ? 'High priority (enlarged)' : w.scale <= 0.85 ? 'Light focus' : 'Balanced';
      lines.push(`- **${w.text}** *(size ${w.scale.toFixed(2)}× · ${emphasis} · ${linkedGoals.length} linked goal${linkedGoals.length === 1 ? '' : 's'})*`);
      if (linkedGoals.length > 0) {
        lines.push(`  - Goals: ${linkedGoals.map((g) => `"${goalName(g)}" (${getTileStatus(g)})`).join(', ')}`);
      }
      if (attachedNotes.length > 0) {
        lines.push('  - Things to keep in mind:');
        for (const n of attachedNotes) {
          lines.push(`    - ${n.text || '(empty note)'}`);
        }
      }
    }
  }
  const rootNotes = notes.filter((n) => n.parentId === root?.id || !n.parentId);
  if (rootNotes.length > 0) {
    lines.push('- **General Reminders (attached to center):**');
    for (const n of rootNotes) {
      lines.push(`  - ${n.text || '(empty note)'}`);
    }
  }
  lines.push('');

  // 2. Vision Board Goals
  lines.push(`## 2. Vision Board Goals (${board.bingo.title} · ${board.bingo.size}×${board.bingo.size})`);
  lines.push('');
  if (board.bingo.tiles.every(isBlankTile)) lines.push('- *(No goals written yet.)*', '');
  board.bingo.tiles.forEach((tile, idx) => {
    if (isBlankTile(tile)) return;
    const status = getTileStatus(tile);
    const badge = status === 'done' ? '[x] DONE' : status === 'missed' ? '[-] DID NOT DO' : '[ ] OPEN';
    const tags = tile.wordIds
      .map((id) => wordById.get(id)?.text)
      .filter((x): x is string => Boolean(x))
      .map((t) => `#${t}`);
    const tagStr = tags.length ? ` · ${tags.join(' ')}` : '';
    const photoStr = tile.mediaId ? ' · 📷 Photo attached' : '';
    lines.push(`### ${idx + 1}. ${badge} — ${goalName(tile)}${tagStr}${photoStr}`);
    if (tile.backNote.trim()) {
      lines.push(`- **Meaning / Why:** ${tile.backNote.trim().replace(/\n+/g, ' ')}`);
    }
    if (tile.completionJournal?.entry.trim()) {
      lines.push(`- **Completion Prompt:** *${tile.completionJournal.prompt}*`);
      lines.push(`- **Reflection (${fmtDate(tile.completionJournal.completedAt)}):** ${tile.completionJournal.entry.trim().replace(/\n+/g, ' ')}`);
    }
    lines.push('');
  });

  // 3. Weekly Habits & Reflections
  lines.push('## 3. Weekly Rituals & Reflections');
  lines.push('');
  if (board.weeklyHabits.length === 0) {
    lines.push('- *(No weekly habits tracked yet.)*');
  } else {
    for (const h of board.weeklyHabits) {
      const totalDots = Object.values(h.weeks).reduce(
        (sum, arr) => sum + arr.filter(Boolean).length,
        0,
      );
      const linkedWord = h.wordId ? wordById.get(h.wordId)?.text : undefined;
      const wordTag = linkedWord ? ` · #${linkedWord}` : '';
      lines.push(
        `- **${h.title}** (${h.targetPerWeek}×/week target${wordTag}) — ${totalDots} total check-in${totalDots === 1 ? '' : 's'}${h.cue ? ` · _Cue: ${h.cue}_` : ''}`,
      );
    }
  }
  const refEntries = Object.entries(board.weeklyReflections)
    .filter(([, r]) => r.focus.trim() || r.win.trim())
    .sort(([a], [b]) => b.localeCompare(a));
  if (refEntries.length > 0) {
    lines.push('');
    lines.push('### Weekly Reflections');
    for (const [weekKey, r] of refEntries) {
      lines.push(`- **${weekKey}:**`);
      if (r.focus.trim()) lines.push(`  - Focus: ${r.focus.trim()}`);
      if (r.win.trim()) lines.push(`  - Small win: ${r.win.trim()}`);
    }
  }
  lines.push('');

  // 4. Time Capsule Status (privacy-safe — NEVER outputs sealed body!)
  lines.push('## 4. Time Capsule Letter');
  lines.push('');
  if (board.timeCapsule.sealed && !board.timeCapsule.earlyBroken) {
    lines.push(`- Status: **Sealed** (opens ${board.timeCapsule.unlockDate}). Content intentionally excluded until unlocked.`);
  } else if (board.timeCapsule.body.trim()) {
    lines.push(`- Status: **Draft / Unsealed** (unlock date: ${board.timeCapsule.unlockDate}). Content kept private inside the app.`);
  } else {
    lines.push(`- Status: Not written yet (target date: ${board.timeCapsule.unlockDate}).`);
  }
  lines.push('');

  // 5. Relationship Graph (makes links super clear for AI year-end analysis)
  lines.push('## 5. How Everything Connects');
  lines.push('');
  if (board.mindMap.edges.length === 0 && board.bingo.tiles.every((t) => t.wordIds.length === 0)) {
    lines.push('- *(No links created yet.)*');
  } else {
    for (const edge of board.mindMap.edges) {
      const from = nodeById.get(edge.fromId)?.text ?? edge.fromId;
      const to = nodeById.get(edge.toId)?.text ?? edge.toId;
      lines.push(`- \`${from}\` → \`${to}\``);
    }
    for (const tile of board.bingo.tiles) {
      for (const wid of tile.wordIds) {
        const w = wordById.get(wid);
        if (w) lines.push(`- \`#${w.text}\` ↔ Goal: "${goalName(tile)}"`);
      }
    }
  }
  lines.push('');

  // 6. Chronological Activity Log
  lines.push('## 6. Chronological Activity Log');
  lines.push('');
  if (events.length === 0) {
    lines.push('- *(Changes you make across 2027 will appear here automatically.)*');
  } else {
    for (const ev of events) {
      lines.push(`- **${fmtDate(ev.timestamp)}** · [${ev.area}] ${ev.summary}`);
    }
  }
  lines.push('');

  return lines.join('\n');
}

export function buildAiSummaryPrompt(markdown: string): string {
  return [
    'You are reflecting on my year 2027 using the structured Vision Board log below.',
    'Please give me a warm, honest, insightful year-in-review covering:',
    '1. Which mind-map Words got the most energy (size, notes, linked goals, completed habits) vs. which stayed quiet.',
    '2. Patterns across the goals I completed vs. marked "did not do" — no guilt, just clear observations.',
    '3. Highlights from my goal completion reflections and weekly small wins.',
    '4. Three gentle suggestions to carry into 2028.',
    '',
    '---',
    '',
    markdown,
  ].join('\n');
}
