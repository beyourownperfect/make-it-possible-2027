// Curated calm, thoughtful journaling prompts shown when completing a 2027 Vision Board goal.

export const COMPLETION_JOURNAL_PROMPTS: string[] = [
  'What small moment or habit actually made this happen?',
  'How does it feel right now compared to the day you pinned this?',
  'What surprised you along the way?',
  'Who or what helped you get across the finish line?',
  'What did you let go of to make room for this?',
  'If past-you could see this today, what would you tell them?',
  'What tiny version of this joy do you want to keep in 2028?',
  'What is one honest detail you never want to forget about this?',
];

export function pickCompletionPrompt(seedIndex = 0): string {
  const idx = Math.abs(seedIndex) % COMPLETION_JOURNAL_PROMPTS.length;
  return COMPLETION_JOURNAL_PROMPTS[idx] ?? COMPLETION_JOURNAL_PROMPTS[0]!;
}
