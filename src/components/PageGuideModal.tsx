// Context-aware "? Guide" modal showing every way to use the CURRENT page (Vision Board, Weekly, or Archive).

import { AnimatePresence, motion } from 'motion/react';
import { HelpCircle, X } from 'lucide-react';
import { useDialog } from './useDialog';
import { playSoftTap } from '../audio/foley';

export type GuidePage = 'bingo' | 'wall' | 'archive';

interface GuideItem {
  title: string;
  detail: string;
  badge?: string;
}

const GUIDES: Record<GuidePage, { heading: string; intro: string; tips: GuideItem[] }> = {
  bingo: {
    heading: 'How to use 2027 Vision Board',
    intro: 'Every square is a 2027 goal with a photo on the front, its meaning & Word tags tucked behind, and a calm journal prompt when you finish it.',
    tips: [
      { title: 'Write your goals', detail: 'Tap an empty square and type what you want. Stuck? Tap Idea for a suggestion, and the shuffle icon for another one.', badge: 'Goals' },
      { title: 'Drop & frame photos', detail: 'Click the photo icon on any square (or drag a Pinterest image onto it). Click the Move icon to drag which part shows and zoom − / +.', badge: 'Photo' },
      { title: 'Tag to Mind-Map Words', detail: 'Add words like Health or Creativity on the Weekly Mind Map, then flip any Vision Board tile to link it — and use the filter chips above the grid!', badge: 'Tags' },
      { title: 'Complete & Journal', detail: 'Marking a goal Done turns it green and opens a gentle journaling prompt. Reflections save on the card back and straight into YEAR_LOG_2027.md.', badge: 'Journal' },
      { title: 'Year-End Review (Green / Red)', detail: 'The Year-End Review button appears on December 1, 2027. Use it to mark every picture Done (green overlay) or Did not do (red overlay) with a live breakdown bar.', badge: 'Review' },
      { title: 'Play with the lights', detail: 'Tap any bulb to switch it, or slide across the string to play it. The bulb button in the top bar switches them all.', badge: 'Lights' },
      { title: 'Optional grid sizes', detail: 'Click the compact size pill (e.g. 3×3 ▾) only if you want to expand to 4×4 or 5×5.', badge: 'Size' },
    ],
  },
  wall: {
    heading: 'How to use the Weekly Page',
    intro: 'Visit once a week for a calm 2-minute check-in on your habits, then shape your empty dotted-grid Vision Board 2027 mind map.',
    tips: [
      { title: 'Tactile Habit Tracker', detail: 'Tap the yellow Today button on any habit for a 1-second check-in, link habits to Mind-Map Words, set gentle weekly targets (e.g. 4×/wk), and write a 2-line reflection.', badge: 'Habits' },
      { title: 'See your whole year', detail: 'Tap Year view to see every week of check-ins for each habit. Tap a square to open that week.', badge: 'Year' },
      { title: 'Drop Mind-Map Words', detail: 'Click + Health, + Wealth, + Relationship, + Creativity (or add custom words) to sprout them from the center "Vision Board 2027" node.', badge: 'Words' },
      { title: 'Resize & Play', detail: 'Select any Word or Note to shrink/enlarge it with − / + or the corner ↘ handle — make top priorities bigger! Drag anything freely on the dotted grid.', badge: 'Resize' },
      { title: 'Pull Strings to Notes', detail: 'Click + Note on the center or any Word to draw an elastic curved string out to a "things to keep in mind" reminder. Tap any string to pluck it!', badge: 'Strings' },
      { title: 'Jump to Tagged Goals', detail: 'Click the "X goals" badge on any Word node to jump straight to the Vision Board filtered to that word.', badge: 'Link' },
    ],
  },
  archive: {
    heading: 'How to use Archive & Year Log',
    intro: 'Your board is yours alone and is saved only in this browser, on this device. Here you have your living .md file, seasonal snapshots, poster export, and full backup.',
    tips: [
      { title: 'Living YEAR_LOG_2027.md', detail: 'Updates automatically on every photo, goal, word, note, journal reflection, and habit change. Copy it with our ready-made AI Summary Prompt at year-end!', badge: '.md Log' },
      { title: 'Optional Auto-Sync (Chrome/Edge)', detail: 'Click Link local .md file to write changes straight to a file on your computer automatically. Safari/Firefox use Copy or Download.', badge: 'Sync' },
      { title: 'Seasonal Snapshots', detail: 'Save named checkpoints (Winter, Spring, Summer, Autumn) so you can revisit or restore past versions anytime.', badge: 'History' },
      { title: 'Printable Poster PNG & Backup', detail: 'Export an A4/Letter poster or download a self-contained .mip2027.json archive containing all embedded photos and logs.', badge: 'Backup' },
      { title: 'Keep your board safe', detail: 'Clearing this browser\'s data, using a private window, or losing the device erases your board. Export a backup now and then; Import Backup brings it back here or on another device.', badge: 'Safe' },
      { title: 'Time Capsule Letter', detail: 'Click the mail icon in the top bar for your Dec 31, 2027 letter. Its text is never leaked into YEAR_LOG_2027.md while sealed.', badge: 'Private' },
    ],
  },
};

interface PageGuideModalProps {
  open: boolean;
  page: GuidePage;
  onClose: () => void;
}

export function PageGuideModal({ open, page, onClose }: PageGuideModalProps) {
  const guide = GUIDES[page];
  const dialogRef = useDialog<HTMLDivElement>({ open, onClose });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161326]/65 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => {
            playSoftTap();
            onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={guide.heading}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-paper text-fg border-[2.5px] border-line shadow-hard-7 overflow-hidden max-h-[85dvh] flex flex-col"
          >
            <div className="flex items-center justify-between gap-2 px-5 py-4 bg-[#ffd166] text-[#231942] shrink-0 border-b-2 border-[#231942]">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5" />
                <h2 className="font-editorial text-xl font-bold">{guide.heading}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSoftTap();
                  onClose();
                }}
                aria-label="Close page guide"
                className="min-w-[40px] min-h-[40px] rounded-full hover:bg-black/10 inline-flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3">
              <p className="text-sm text-fg-muted leading-relaxed">{guide.intro}</p>
              <div className="space-y-2.5">
                {guide.tips.map((tip) => (
                  <div
                    key={tip.title}
                    className="rounded-xl bg-well border-2 border-line p-3 flex items-start gap-3"
                  >
                    {tip.badge && (
                      <span className="font-stamp text-[10px] font-bold uppercase px-2 py-0.5 rounded-sm bg-solid text-solid-fg shrink-0 mt-0.5">
                        {tip.badge}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold">{tip.title}</div>
                      <p className="text-xs text-fg-muted leading-relaxed mt-0.5">{tip.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
