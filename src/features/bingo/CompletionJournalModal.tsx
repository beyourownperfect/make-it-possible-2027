// Cozy completion journaling prompt modal opened whenever a Vision Board goal is marked Done ✓.
// Completely skippable — saved reflections live on the goal card back AND in YEAR_LOG_2027.md.

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import { type BingoTile, type MindMapNode, TEXT_LIMITS } from '../../domain/board';
import { useDialog } from '../../components/useDialog';
import { goalName } from '../../domain/bingo';
import { pickCompletionPrompt } from '../../domain/journalPrompts';
import { playSaveChime, playSoftTap } from '../../audio/foley';

interface CompletionJournalModalProps {
  tile: BingoTile | null;
  imageUrl: string | null;
  words: MindMapNode[];
  onSave: (tileId: string, prompt: string, entry: string) => void;
  onClose: () => void;
}

export function CompletionJournalModal({
  tile,
  imageUrl,
  words,
  onSave,
  onClose,
}: CompletionJournalModalProps) {
  // The question already answered stays on the page until another one is asked for
  const [savedPrompt, setSavedPrompt] = useState<string | null>(null);
  const [promptIdx, setPromptIdx] = useState(0);
  const [entry, setEntry] = useState('');

  useEffect(() => {
    if (!tile) return;
    setEntry(tile.completionJournal?.entry ?? '');
    setSavedPrompt(tile.completionJournal?.entry ? tile.completionJournal.prompt : null);
    setPromptIdx(Math.floor(Math.random() * 8));
  }, [tile]);

  const activePrompt = savedPrompt ?? pickCompletionPrompt(promptIdx);

  const saveEntry = () => {
    if (!tile) return;
    playSaveChime();
    onSave(tile.id, activePrompt, entry.trim());
    onClose();
  };

  /** Closing without choosing Skip keeps what was written. */
  const dismiss = () => {
    const written = entry.trim();
    if (written && written !== tile?.completionJournal?.entry) {
      saveEntry();
      return;
    }
    playSoftTap();
    onClose();
  };
  const dialogRef = useDialog<HTMLDivElement>({ open: tile !== null, onClose: dismiss });

  const linkedWords = tile
    ? words.filter((w) => tile.wordIds.includes(w.id))
    : [];

  return (
    <AnimatePresence>
      {tile && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#161326]/65 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={dismiss}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Goal completion journal"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-paper text-fg border-[2.5px] border-line shadow-hard-7 overflow-hidden max-h-[calc(100dvh-2rem)] flex flex-col"
          >
            <div className="flex items-center justify-between gap-2 px-5 py-4 shrink-0 bg-[#46a87e] border-b-2 border-[#231942]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-[#14201b] shrink-0" />
                <div>
                  <div className="font-stamp text-[10px] font-bold uppercase tracking-[0.12em] text-[#14201b]">
                    Goal Completed · Pause &amp; Note It
                  </div>
                  <h2 className="font-editorial text-xl font-bold text-[#14201b] leading-tight">
                    {goalName(tile)}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close journal modal"
                className="min-w-[38px] min-h-[38px] rounded-full hover:bg-black/10 inline-flex items-center justify-center text-[#14201b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {(imageUrl || linkedWords.length > 0) && (
                <div className="flex items-center gap-3">
                  {imageUrl && (
                    <img
                      src={imageUrl}
                      alt={goalName(tile)}
                      className="w-14 h-14 rounded-lg object-cover border-2 border-line shrink-0"
                    />
                  )}
                  <div className="flex flex-wrap gap-1.5 min-w-0">
                    {linkedWords.map((w) => (
                      <span
                        key={w.id}
                        className="font-stamp text-[10px] font-bold px-2 py-0.5 rounded-full border border-line"
                        style={{ backgroundColor: w.color, color: '#231942' }}
                      >
                        #{w.text}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-well-tint border-2 border-line p-3 flex items-start justify-between gap-2">
                <p className="font-editorial text-base font-semibold leading-snug text-fg">
                  {activePrompt}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setSavedPrompt(null);
                    setPromptIdx((i) => i + 1);
                  }}
                  title="Try another prompt"
                  aria-label="New journaling prompt"
                  className="shrink-0 min-w-[32px] min-h-[32px] rounded-lg bg-paper border border-line inline-flex items-center justify-center hover:bg-wash"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <textarea
                data-autofocus
                maxLength={TEXT_LIMITS.journalEntry}
                rows={4}
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                placeholder="Write a few honest lines for your 2027 Year Log…"
                aria-label="Completion journal reflection"
                className="w-full rounded-xl bg-well border-2 border-line p-3 text-sm leading-relaxed field"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    onClose();
                  }}
                  className="min-h-[42px] px-4 rounded-lg text-xs font-bold bg-well border-2 border-line hover:bg-wash"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  onClick={saveEntry}
                  className="min-h-[42px] px-5 rounded-lg text-xs font-bold bg-solid text-solid-fg border-2 border-line shadow-[2px_2px_0_#f05a3e] hover:bg-solid-hover"
                >
                  Save Reflection
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
