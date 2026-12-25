// Cozy completion journaling prompt modal opened whenever a Vision Board goal is marked Done ✓.
// Completely skippable — saved reflections live on the goal card back AND in YEAR_LOG_2027.md.

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import type { BingoTile, MindMapNode } from '../../domain/board';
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
  const [promptIdx, setPromptIdx] = useState(0);
  const [entry, setEntry] = useState('');

  useEffect(() => {
    if (!tile) return;
    setEntry(tile.completionJournal?.entry ?? '');
    setPromptIdx(Math.floor(Math.random() * 8));
  }, [tile]);

  const activePrompt =
    tile?.completionJournal?.prompt && entry === tile.completionJournal.entry
      ? tile.completionJournal.prompt
      : pickCompletionPrompt(promptIdx);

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
          onClick={() => {
            playSoftTap();
            onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Goal completion journal"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white text-[#231942] border-[2.5px] border-[#231942] shadow-[7px_7px_0_#231942] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-5 py-4 bg-[#46a87e] border-b-2 border-[#231942]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#14201b]" />
                <div>
                  <div className="font-stamp text-[10px] font-bold uppercase tracking-[0.2em] text-[#14201b]/80">
                    Goal Completed · Pause &amp; Note It
                  </div>
                  <h2 className="font-editorial text-lg font-bold text-[#14201b] leading-tight">
                    {tile.label}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSoftTap();
                  onClose();
                }}
                aria-label="Close journal modal"
                className="min-w-[38px] min-h-[38px] rounded-full hover:bg-black/10 inline-flex items-center justify-center text-[#14201b]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {(imageUrl || linkedWords.length > 0) && (
                <div className="flex items-center gap-3">
                  {imageUrl && (
                    <img
                      src={imageUrl}
                      alt={tile.label}
                      className="w-14 h-14 rounded-lg object-cover border-2 border-[#231942] shrink-0"
                    />
                  )}
                  <div className="flex flex-wrap gap-1.5 min-w-0">
                    {linkedWords.map((w) => (
                      <span
                        key={w.id}
                        className="font-stamp text-[10px] font-bold px-2 py-0.5 rounded-full border border-[#231942]"
                        style={{ backgroundColor: w.color, color: '#231942' }}
                      >
                        #{w.text}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-[#fff6d9] border-2 border-[#231942] p-3 flex items-start justify-between gap-2">
                <p className="font-editorial text-sm font-semibold leading-snug text-[#231942]">
                  {activePrompt}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setPromptIdx((i) => i + 1);
                  }}
                  title="Try another prompt"
                  aria-label="New journaling prompt"
                  className="shrink-0 min-w-[32px] min-h-[32px] rounded-lg bg-white border border-[#231942] inline-flex items-center justify-center hover:bg-[#ffd166]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <textarea
                autoFocus
                rows={4}
                value={entry}
                onChange={(e) => setEntry(e.target.value)}
                placeholder="Write a few honest lines for your 2027 Year Log…"
                aria-label="Completion journal reflection"
                className="w-full rounded-xl bg-[#f8f6f0] border-2 border-[#231942] p-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#2d63e2]"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    onClose();
                  }}
                  className="min-h-[42px] px-4 rounded-lg text-xs font-bold bg-[#f8f6f0] border-2 border-[#231942] hover:bg-[#ffd166]/40"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSaveChime();
                    onSave(tile.id, activePrompt, entry.trim());
                    onClose();
                  }}
                  className="min-h-[42px] px-5 rounded-lg text-xs font-bold bg-[#231942] text-[#ffd166] border-2 border-[#231942] shadow-[2px_2px_0_#f05a3e] hover:bg-[#342661]"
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
