import { z } from 'zod';

/** Text lengths the saved board accepts. Inputs use the same numbers, so nothing typed is rejected later. */
export const TEXT_LIMITS = {
  boardTitle: 60,
  goalLabel: 90,
  goalNote: 600,
  journalEntry: 2000,
  mindMapText: 200,
  habitTitle: 60,
  reflection: 240,
  capsuleBody: 4000,
  capsuleSignature: 80,
  snapshotLabel: 60,
  activitySummary: 300,
} as const;

/** Light and dark. The ids are older than the names, and saved boards use them. */
export const SurfaceIdSchema = z.enum(['newsprint', 'night']);
export type SurfaceId = z.infer<typeof SurfaceIdSchema>;

export const BingoStatusSchema = z.enum(['pending', 'done', 'missed']);
export type BingoStatus = z.infer<typeof BingoStatusSchema>;

export const CompletionJournalSchema = z.object({
  prompt: z.string().max(240),
  entry: z.string().max(TEXT_LIMITS.journalEntry),
  completedAt: z.string(),
});
export type CompletionJournal = z.infer<typeof CompletionJournalSchema>;

export const BingoTileSchema = z.object({
  id: z.string().min(1),
  label: z.string().max(TEXT_LIMITS.goalLabel),
  mediaId: z.string().nullable().default(null),
  mediaPosX: z.number().min(0).max(100).default(50),
  mediaPosY: z.number().min(0).max(100).default(50),
  mediaZoom: z.number().min(1).max(2.4).default(1),
  backNote: z.string().max(TEXT_LIMITS.goalNote).default(''),
  wordIds: z.array(z.string()).max(6).default([]),
  completionJournal: CompletionJournalSchema.nullable().default(null),
  status: BingoStatusSchema.optional(),
  stamped: z.boolean(),
  stampedAt: z.string().nullable(),
  stampRotation: z.number().min(-25).max(25),
  stampStyle: z.enum(['ink', 'wax']).default('ink'),
  isFree: z.boolean().default(false),
});
export type BingoTile = z.infer<typeof BingoTileSchema>;

export const BingoCardSchema = z.object({
  size: z.union([z.literal(3), z.literal(4), z.literal(5)]),
  title: z.string().max(TEXT_LIMITS.boardTitle),
  tiles: z.array(BingoTileSchema),
  // Goals that do not fit the current grid size. They come back when the grid grows again.
  parkedTiles: z.array(BingoTileSchema).default([]),
});
export type BingoCard = z.infer<typeof BingoCardSchema>;

export const MINDMAP_WIDTH = 1600;
export const MINDMAP_HEIGHT = 900;

export const MindMapNodeSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['root', 'category', 'note']),
  text: z.string().max(TEXT_LIMITS.mindMapText),
  x: z.number(),
  y: z.number(),
  scale: z.number().min(0.7).max(2.0).default(1),
  color: z.string().min(3).max(32).default('#2d63e2'),
  parentId: z.string().nullable().default(null),
});
export type MindMapNode = z.infer<typeof MindMapNodeSchema>;

export const MindMapEdgeSchema = z.object({
  id: z.string().min(1),
  fromId: z.string().min(1),
  toId: z.string().min(1),
  color: z.string().min(3).max(32).default('#2d63e2'),
});
export type MindMapEdge = z.infer<typeof MindMapEdgeSchema>;

export const MindMapStateSchema = z.object({
  nodes: z.array(MindMapNodeSchema),
  edges: z.array(MindMapEdgeSchema),
});
export type MindMapState = z.infer<typeof MindMapStateSchema>;

export const WeeklyHabitSchema = z.object({
  id: z.string().min(1),
  // May be empty while someone is retyping the name.
  title: z.string().max(TEXT_LIMITS.habitTitle),
  cue: z.string().max(80).default(''),
  wordId: z.string().nullable().default(null),
  targetPerWeek: z.number().int().min(1).max(7).default(4),
  // Map of 'YYYY-Www' -> 7-boolean array (Mon..Sun)
  weeks: z.record(z.string(), z.array(z.boolean()).length(7)).default({}),
});
export type WeeklyHabit = z.infer<typeof WeeklyHabitSchema>;

export const WeeklyReflectionSchema = z.object({
  focus: z.string().max(TEXT_LIMITS.reflection).default(''),
  win: z.string().max(TEXT_LIMITS.reflection).default(''),
});
export type WeeklyReflection = z.infer<typeof WeeklyReflectionSchema>;

export const ActivityAreaSchema = z.enum([
  'vision-board',
  'photo',
  'mind-map',
  'weekly',
  'journal',
  'capsule',
  'system',
]);
export type ActivityArea = z.infer<typeof ActivityAreaSchema>;

export const ActivityEventSchema = z.object({
  id: z.string().min(1),
  timestamp: z.string(),
  area: ActivityAreaSchema,
  summary: z.string().min(1).max(TEXT_LIMITS.activitySummary),
  dedupeKey: z.string().optional(),
});
export type ActivityEvent = z.infer<typeof ActivityEventSchema>;

export const TimeCapsuleSchema = z.object({
  body: z.string().max(TEXT_LIMITS.capsuleBody),
  signedAs: z.string().max(TEXT_LIMITS.capsuleSignature),
  sealed: z.boolean(),
  sealedAt: z.string().nullable(),
  unlockDate: z.string(), // ISO date string '2027-12-31'
  sealColor: z.enum(['crimson', 'brass', 'pine', 'cobalt']).default('crimson'),
  earlyBroken: z.boolean().default(false),
});
export type TimeCapsule = z.infer<typeof TimeCapsuleSchema>;

export function createStarterMindMap(): MindMapState {
  return {
    nodes: [
      {
        id: 'mm_root',
        kind: 'root',
        text: 'Vision Board 2027',
        x: 660,
        y: 380,
        scale: 1.15,
        color: '#231942',
        parentId: null,
      },
    ],
    edges: [],
  };
}

export const BoardStateSchema = z.object({
  schemaVersion: z.literal(1),
  title: z.string().min(1).max(80),
  year: z.number().int().default(2027),
  surface: SurfaceIdSchema,
  // The first version had a free-form wall. Nothing shows it any more, but what people
  // made there stays in their saved board and backups exactly as it was.
  showZones: z.unknown().optional(),
  zones: z.array(z.unknown()).default([]),
  items: z.array(z.unknown()).default([]),
  twines: z.array(z.unknown()).default([]),
  doodles: z.array(z.unknown()).default([]),
  bingo: BingoCardSchema,
  /** Set once the sample goals of early versions are gone, so an idea picked later is never taken for one. */
  demoGoalsCleared: z.boolean().optional(),
  mindMap: MindMapStateSchema.default(() => createStarterMindMap()),
  weeklyHabits: z.array(WeeklyHabitSchema).default([]),
  weeklyReflections: z.record(z.string(), WeeklyReflectionSchema).default({}),
  timeCapsule: TimeCapsuleSchema,
  updatedAt: z.string(),
});
export type BoardState = z.infer<typeof BoardStateSchema>;

export const SnapshotSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(TEXT_LIMITS.snapshotLabel),
  season: z.enum(['Winter', 'Spring', 'Summer', 'Autumn', 'Milestone']),
  createdAt: z.string(),
  itemCount: z.number().int().nonnegative(),
  stampedBingoCount: z.number().int().nonnegative(),
  board: BoardStateSchema,
});
export type BoardSnapshot = z.infer<typeof SnapshotSchema>;

export const BackupArchiveSchema = z.object({
  format: z.literal('make-it-possible-backup'),
  version: z.literal(1),
  exportedAt: z.string(),
  board: BoardStateSchema,
  snapshots: z.array(SnapshotSchema).default([]),
  activityLog: z.array(ActivityEventSchema).default([]),
  media: z.record(z.string(), z.string()), // mediaId -> data:image/...;base64,...
});
export type BackupArchive = z.infer<typeof BackupArchiveSchema>;

export function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

/** Offered one at a time on a blank square. */
export const GOAL_IDEAS = [
  'Read 12 books that move me',
  'Take a slow weekend trip',
  'Try pottery or printmaking',
  'Host a cozy dinner night',
  'Keep a morning tea ritual',
  'Walk somewhere new monthly',
  'Cook 10 recipes from scratch',
  'Write a handwritten letter',
  'Learn a song or craft skill',
  'Unplug for a full Sunday',
  'Finish a creative project',
  'Refresh one corner of home',
  'Watch a sunrise outdoors',
  'Build a calm sleep rhythm',
  'Visit a quiet museum or park',
  'Celebrate a small win weekly',
  'Fill a pocket sketchbook',
  'Say no with kindness',
  'Swim in open water',
  'Revisit an old favorite book',
  'Try a solo café morning',
  'Save for something joyful',
  'Plant herbs by the window',
  'Print 2027 favorite photos',
  'Keep my word to myself',
];

/** A square nobody has written on yet. */
export function createBlankTile(size: number, i: number): BingoTile {
  return {
    id: `bingo_${size}_${i}`,
    label: '',
    mediaId: null,
    mediaPosX: 50,
    mediaPosY: 50,
    mediaZoom: 1,
    backNote: '',
    wordIds: [],
    completionJournal: null,
    stamped: false,
    stampedAt: null,
    stampRotation: ((i * 7) % 15) - 7,
    stampStyle: i % 3 === 0 ? 'wax' : 'ink',
    isFree: false,
  };
}

export function createStarterBingo(size: 3 | 4 | 5 = 3): BingoCard {
  const tiles = Array.from({ length: size * size }, (_, i) => createBlankTile(size, i));
  return { size, title: '2027 Vision Board', tiles, parkedTiles: [] };
}

export function createStarterHabits(): WeeklyHabit[] {
  return [
    {
      id: 'habit_tea',
      title: 'Slow morning start',
      cue: '10 quiet min before phone',
      wordId: null,
      targetPerWeek: 5,
      weeks: {},
    },
    {
      id: 'habit_move',
      title: 'Move outside',
      cue: 'Walk, stretch, or run',
      wordId: null,
      targetPerWeek: 4,
      weeks: {},
    },
    {
      id: 'habit_make',
      title: 'Make one small thing',
      cue: 'Write, sketch, code, or cook',
      wordId: null,
      targetPerWeek: 3,
      weeks: {},
    },
  ];
}

export function getWeekDates(weekKey: string): Array<{ label: string; dayNum: number; isToday: boolean }> {
  const shortDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const m = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  const now = new Date();
  const baseDate = (() => {
    if (!m) return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const year = Number(m[1]);
    const week = Number(m[2]);
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const dayNum = jan4.getUTCDay() || 7;
    return new Date(jan4.getTime() + (week - 1) * 7 * 86400000 - (dayNum - 1) * 86400000);
  })();
  const todayStr = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  return shortDays.map((label, idx) => {
    const dt = new Date(baseDate.getTime() + idx * 86400000);
    const key = `${dt.getUTCFullYear()}-${dt.getUTCMonth()}-${dt.getUTCDate()}`;
    return {
      label,
      dayNum: dt.getUTCDate(),
      isToday: key === todayStr,
    };
  });
}

export function getIsoWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function shiftWeekKey(weekKey: string, deltaWeeks: number): string {
  const m = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!m) return getIsoWeekKey();
  const year = Number(m[1]);
  const week = Number(m[2]);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dayNum = jan4.getUTCDay() || 7;
  const monday = new Date(jan4.getTime() + (week - 1) * 7 * 86400000 - (dayNum - 1) * 86400000);
  monday.setUTCDate(monday.getUTCDate() + deltaWeeks * 7);
  // getIsoWeekKey reads the local calendar day, so hand it that day in local time.
  // Passing the UTC instant lands on Sunday anywhere west of Greenwich.
  return getIsoWeekKey(
    new Date(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate()),
  );
}

export function createStarterBoard(): BoardState {
  return {
    schemaVersion: 1,
    title: 'Make it POSSIBLE!',
    year: 2027,
    surface: 'newsprint',
    zones: [],
    items: [],
    twines: [],
    doodles: [],
    bingo: createStarterBingo(3),
    demoGoalsCleared: true,
    mindMap: createStarterMindMap(),
    weeklyHabits: createStarterHabits(),
    weeklyReflections: {},
    timeCapsule: {
      body: '',
      signedAs: '',
      sealed: false,
      sealedAt: null,
      unlockDate: '2027-12-31',
      sealColor: 'crimson',
      earlyBroken: false,
    },
    updatedAt: new Date().toISOString(),
  };
}
