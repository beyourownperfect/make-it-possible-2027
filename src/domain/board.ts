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

export const SurfaceIdSchema = z.enum(['newsprint', 'riso-mint', 'butter', 'night']);
export type SurfaceId = z.infer<typeof SurfaceIdSchema>;

export const SURFACE_OPTIONS: Array<{
  id: SurfaceId;
  label: string;
  subtitle: string;
  swatch: string;
}> = [
  { id: 'newsprint', label: 'Newsprint', subtitle: 'Crisp editorial sheet', swatch: '#f8f6f0' },
  { id: 'riso-mint', label: 'Riso Mint', subtitle: 'Fresh print-shop mint', swatch: '#ebf6ef' },
  { id: 'butter', label: 'Butter Zine', subtitle: 'Sunny morning wash', swatch: '#fff6d9' },
  { id: 'night', label: 'Night Issue', subtitle: 'Plum ink & bright pops', swatch: '#1b1730' },
];

export const FastenerKindSchema = z.enum([
  'none',
  'pin-crimson',
  'pin-brass',
  'pin-pine',
  'pin-cobalt',
  'pin-cream',
  'tape-kraft',
  'tape-sage',
  'tape-rose',
  'tape-gold',
  'paperclip',
  'wax-crimson',
  'wax-pine',
  'wax-brass',
]);
export type FastenerKind = z.infer<typeof FastenerKindSchema>;

export const PolaroidFrameSchema = z.enum(['polaroid', 'torn', 'film', 'matte', 'stamp']);
export type PolaroidFrame = z.infer<typeof PolaroidFrameSchema>;

export const DoodleStrokeSchema = z.object({
  id: z.string().min(1),
  tool: z.enum(['pencil', 'highlighter']),
  color: z.string().min(3).max(32),
  width: z.number().min(1).max(36),
  // Flat normalized or pixel coords [x0, y0, x1, y1, ...]
  points: z.array(z.number()).max(6000),
});
export type DoodleStroke = z.infer<typeof DoodleStrokeSchema>;

export const ZoneSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(48),
  x: z.number(),
  y: z.number(),
  width: z.number().min(160).max(1400),
  height: z.number().min(120).max(1200),
  accent: z.string().min(3).max(32),
});
export type Zone = z.infer<typeof ZoneSchema>;

export const PocketSlipSchema = z.object({
  id: z.string().min(1),
  text: z.string().max(240),
  tone: z.enum(['ivory', 'parchment', 'blush', 'sage']).default('ivory'),
});
export type PocketSlip = z.infer<typeof PocketSlipSchema>;

const BaseItemSchema = z.object({
  id: z.string().min(1),
  x: z.number(),
  y: z.number(),
  width: z.number().min(90).max(640),
  rotation: z.number().min(-35).max(35),
  zIndex: z.number().int(),
  fastener: FastenerKindSchema.default('pin-brass'),
  locked: z.boolean().optional(),
});

export const WordItemSchema = BaseItemSchema.extend({
  kind: z.literal('word'),
  word: z.string().min(1).max(32),
  subtitle: z.string().max(120),
  sealColor: z.enum(['crimson', 'brass', 'pine', 'cobalt']).default('crimson'),
});

export const PolaroidItemSchema = BaseItemSchema.extend({
  kind: z.literal('polaroid'),
  mediaId: z.string().nullable(),
  caption: z.string().max(120),
  backNote: z.string().max(800),
  dateLabel: z.string().max(40),
  tags: z.array(z.string().max(24)).max(6),
  frame: PolaroidFrameSchema.default('polaroid'),
  backDoodles: z.array(DoodleStrokeSchema).default([]),
});

export const QuoteItemSchema = BaseItemSchema.extend({
  kind: z.literal('quote'),
  text: z.string().max(500),
  source: z.string().max(120),
  url: z.string().max(500).default(''),
});

export const SwatchItemSchema = BaseItemSchema.extend({
  kind: z.literal('swatch'),
  title: z.string().max(60),
  colors: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(2).max(6),
});

export const TicketItemSchema = BaseItemSchema.extend({
  kind: z.literal('ticket'),
  title: z.string().max(80),
  subtitle: z.string().max(80),
  stubCode: z.string().max(16),
  dateLabel: z.string().max(32),
  tint: z.enum(['cream', 'sage', 'rose', 'cobalt']).default('cream'),
});

export const PocketItemSchema = BaseItemSchema.extend({
  kind: z.literal('pocket'),
  label: z.string().max(60),
  slips: z.array(PocketSlipSchema).max(16),
});

export const RitualItemSchema = BaseItemSchema.extend({
  kind: z.literal('ritual'),
  title: z.string().max(60),
  cue: z.string().max(80),
  // Soft weekly dots (7 booleans, calm non-punishing check-in)
  dots: z.array(z.boolean()).length(7),
});

export const BoardItemSchema = z.discriminatedUnion('kind', [
  WordItemSchema,
  PolaroidItemSchema,
  QuoteItemSchema,
  SwatchItemSchema,
  TicketItemSchema,
  PocketItemSchema,
  RitualItemSchema,
]);
export type BoardItem = z.infer<typeof BoardItemSchema>;
export type WordItem = z.infer<typeof WordItemSchema>;
export type PolaroidItem = z.infer<typeof PolaroidItemSchema>;
export type QuoteItem = z.infer<typeof QuoteItemSchema>;
export type SwatchItem = z.infer<typeof SwatchItemSchema>;
export type TicketItem = z.infer<typeof TicketItemSchema>;
export type PocketItem = z.infer<typeof PocketItemSchema>;
export type RitualItem = z.infer<typeof RitualItemSchema>;

export const TwineSchema = z.object({
  id: z.string().min(1),
  fromId: z.string().min(1),
  toId: z.string().min(1),
  color: z.enum(['crimson', 'gold', 'linen', 'pine']).default('crimson'),
});
export type Twine = z.infer<typeof TwineSchema>;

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

export const BOARD_WIDTH = 1600;
export const BOARD_HEIGHT = 1040;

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
  showZones: z.boolean().default(true),
  zones: z.array(ZoneSchema),
  items: z.array(BoardItemSchema),
  twines: z.array(TwineSchema),
  doodles: z.array(DoodleStrokeSchema),
  bingo: BingoCardSchema,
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

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function createStarterBingo(size: 3 | 4 | 5 = 3): BingoCard {
  const prompts = [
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
  const total = size * size;
  const centerIdx = size % 2 === 1 ? Math.floor(total / 2) : -1;
  const tiles: BingoTile[] = Array.from({ length: total }, (_, i) => ({
    id: `bingo_${size}_${i}`,
    label: i === centerIdx ? '2027 Anchor Goal' : (prompts[i] ?? 'Add a 2027 goal'),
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
  }));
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
  const wordId = 'item_word_2027';
  const polaroid1 = 'item_pol_morning';
  const polaroid2 = 'item_pol_travel';
  const quoteId = 'item_quote_1';
  const ticketId = 'item_ticket_1';
  const pocketId = 'item_pocket_1';
  const swatchId = 'item_swatch_1';
  const ritualId = 'item_ritual_1';

  return {
    schemaVersion: 1,
    title: 'Make it POSSIBLE!',
    year: 2027,
    surface: 'newsprint',
    showZones: true,
    zones: [
      { id: 'zone_craft', label: '01 / Make', x: 52, y: 54, width: 470, height: 430, accent: '#2d63e2' },
      { id: 'zone_travel', label: '02 / Go', x: 1068, y: 54, width: 480, height: 430, accent: '#f05a3e' },
      { id: 'zone_home', label: '03 / Rest', x: 52, y: 520, width: 470, height: 458, accent: '#46a87e' },
      { id: 'zone_people', label: '04 / People', x: 1068, y: 520, width: 480, height: 458, accent: '#ffd166' },
    ],
    items: [
      {
        id: wordId,
        kind: 'word',
        x: 615,
        y: 345,
        width: 370,
        rotation: -0.6,
        zIndex: 10,
        fastener: 'pin-cobalt',
        word: 'POSSIBLE.',
        subtitle: 'Bold year. Calm pace. Less filler.',
        sealColor: 'crimson',
      },
      {
        id: polaroid1,
        kind: 'polaroid',
        x: 112,
        y: 122,
        width: 226,
        rotation: -2.8,
        zIndex: 4,
        fastener: 'tape-gold',
        mediaId: null,
        caption: 'Slow mornings & making',
        backNote: 'Drop a photo here (or paste with Ctrl/Cmd+V). Click flip ↻ to write your 2027 note or sketch on the back.',
        dateLabel: 'JAN 2027',
        tags: ['make', 'ritual'],
        frame: 'polaroid',
        backDoodles: [],
      },
      {
        id: polaroid2,
        kind: 'polaroid',
        x: 1140,
        y: 122,
        width: 228,
        rotation: 2.6,
        zIndex: 5,
        fastener: 'pin-crimson',
        mediaId: null,
        caption: 'Somewhere bright & new',
        backNote: 'Where do you want to wake up in 2027? Drop a photo of the light, mountains, ocean, or café you picture.',
        dateLabel: 'SUMMER 27',
        tags: ['go'],
        frame: 'stamp',
        backDoodles: [],
      },
      {
        id: quoteId,
        kind: 'quote',
        x: 612,
        y: 92,
        width: 342,
        rotation: 1.0,
        zIndex: 3,
        fastener: 'tape-sage',
        text: 'How we spend our days is, of course, how we spend our lives.',
        source: 'Annie Dillard',
        url: '',
      },
      {
        id: ticketId,
        kind: 'ticket',
        x: 1110,
        y: 590,
        width: 282,
        rotation: -2.0,
        zIndex: 6,
        fastener: 'paperclip',
        title: 'First Big Creative Trip',
        subtitle: 'Window seat · One sketchbook',
        stubCode: '2027-A1',
        dateLabel: 'AUTUMN 27',
        tint: 'cobalt',
      },
      {
        id: pocketId,
        kind: 'pocket',
        x: 108,
        y: 592,
        width: 274,
        rotation: 1.4,
        zIndex: 7,
        fastener: 'pin-pine',
        label: 'Pocket of Good Ideas',
        slips: [
          { id: 'slip_1', text: 'Ship one playful thing every month.', tone: 'ivory' },
          { id: 'slip_2', text: 'Sunlight across the desk before 9 AM.', tone: 'parchment' },
          { id: 'slip_3', text: 'Protect slow Sunday mornings.', tone: 'sage' },
        ],
      },
      {
        id: swatchId,
        kind: 'swatch',
        x: 615,
        y: 668,
        width: 314,
        rotation: -0.9,
        zIndex: 2,
        fastener: 'pin-cream',
        title: '2027 Issue Palette',
        colors: ['#231942', '#f05a3e', '#2d63e2', '#ffd166', '#46a87e'],
      },
      {
        id: ritualId,
        kind: 'ritual',
        x: 1152,
        y: 775,
        width: 256,
        rotation: 1.8,
        zIndex: 6,
        fastener: 'tape-rose',
        title: 'Morning Tea & Page',
        cue: '10 quiet minutes before screens',
        dots: [true, true, false, false, false, false, false],
      },
    ],
    twines: [
      { id: 'twine_1', fromId: wordId, toId: polaroid1, color: 'gold' },
      { id: 'twine_2', fromId: wordId, toId: polaroid2, color: 'crimson' },
      { id: 'twine_3', fromId: wordId, toId: ticketId, color: 'pine' },
    ],
    doodles: [],
    bingo: createStarterBingo(3),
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
