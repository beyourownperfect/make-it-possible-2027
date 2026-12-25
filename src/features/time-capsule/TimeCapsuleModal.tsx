// Perforated "DO NOT PEEK · Sealed Edition 2027" tear-strip Time Capsule!
// Zero Victorian wax — crisp risograph tear-tab ritual with honest client-side device clock.

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, Scissors, X } from 'lucide-react';
import type { TimeCapsule } from '../../domain/board';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { playEnvelopeUnfold, playPaperRip, playSoftTap, playStampThump, playWaxPool } from '../../audio/foley';

const STRIP_COLORS: Record<TimeCapsule['sealColor'], { bg: string; fg: string }> = {
  crimson: { bg: '#f05a3e', fg: '#ffffff' },
  brass: { bg: '#ffd166', fg: '#231942' },
  pine: { bg: '#46a87e', fg: '#14201b' },
  cobalt: { bg: '#2d63e2', fg: '#ffffff' },
};

function getDaysRemaining(unlockIso: string): number {
  const target = new Date(`${unlockIso}T00:00:00`);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

interface TimeCapsuleModalProps {
  open: boolean;
  capsule: TimeCapsule;
  onChange: (next: TimeCapsule) => void;
  onClose: () => void;
}

export function TimeCapsuleModal({ open, capsule, onChange, onClose }: TimeCapsuleModalProps) {
  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [confirmEarly, setConfirmEarly] = useState(false);
  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  const daysLeft = getDaysRemaining(capsule.unlockDate);
  const isDateUnlocked = daysLeft === 0;
  const canRead = !capsule.sealed || isDateUnlocked || capsule.earlyBroken;
  const accent = STRIP_COLORS[capsule.sealColor];

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stopHold = () => {
    setHolding(false);
    setHoldProgress(0);
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
  };

  const completeSeal = () => {
    stopHold();
    playStampThump();
    onChange({
      ...capsule,
      sealed: true,
      earlyBroken: false,
      sealedAt: new Date().toISOString(),
    });
  };

  const startHold = () => {
    if (!capsule.body.trim()) return;
    setHolding(true);
    playWaxPool();
    holdStartRef.current = performance.now();
    const duration = 850;
    const tick = () => {
      const elapsed = performance.now() - holdStartRef.current;
      const pct = Math.min(1, elapsed / duration);
      setHoldProgress(pct);
      if (pct < 1) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        completeSeal();
      }
    };
    rafRef.current = window.requestAnimationFrame(tick);
  };

  const tearOpen = () => {
    playPaperRip();
    window.setTimeout(() => playEnvelopeUnfold(), 140);
    setConfirmEarly(false);
    onChange({ ...capsule, earlyBroken: true, sealed: false });
  };

  return (
    <>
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
              role="dialog"
              aria-modal="true"
              aria-label="Letter to December 2027 Self"
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl bg-white text-[#231942] border-[2.5px] border-[#231942] shadow-[7px_7px_0_#231942] overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 bg-[#231942] text-white">
                <div>
                  <p className="font-stamp text-[10px] font-bold uppercase tracking-[0.22em] text-[#ffd166]">
                    Sealed Edition · Do Not Peek
                  </p>
                  <h2 className="font-editorial text-xl font-bold">Letter to Dec 2027 Self</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    onClose();
                  }}
                  aria-label="Close time capsule"
                  className="min-w-[44px] min-h-[44px] rounded-full hover:bg-white/15 inline-flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 sm:p-6">
                {!canRead ? (
                  <div className="text-center py-5 space-y-5">
                    <div
                      className="mx-auto w-full max-w-xs rounded-xl border-2 border-[#231942] shadow-[4px_4px_0_#231942] overflow-hidden"
                      style={{ backgroundColor: accent.bg, color: accent.fg }}
                    >
                      <div className="px-4 py-5 border-b-2 border-dashed border-current/40 flex flex-col items-center gap-2">
                        <Lock className="w-7 h-7" />
                        <div className="font-editorial text-2xl font-bold">DO NOT PEEK</div>
                        <div className="font-stamp text-xs font-bold">
                          {capsule.unlockDate} · {daysLeft} days left
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playSoftTap();
                          setConfirmEarly(true);
                        }}
                        className="w-full min-h-[46px] px-4 text-xs font-stamp font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-black/10 transition-colors"
                      >
                        <Scissors className="w-4 h-4" />
                        <span>Tear strip early →</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#5a5075] max-w-sm mx-auto leading-relaxed">
                      This is a playful ritual lock on your device clock (not server encryption).
                      Leave it zipped until Dec 31, 2027 — or tear the strip open anytime.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <textarea
                      value={capsule.body}
                      onChange={(e) => onChange({ ...capsule, body: e.target.value })}
                      rows={8}
                      placeholder="Dear December 2027 me,&#10;&#10;Here's what feels exciting right now, what I hope we try, and what I promise to enjoy slowly…"
                      className="w-full rounded-xl bg-[#f8f6f0] border-2 border-[#231942] p-4 font-editorial text-base leading-relaxed text-[#231942] placeholder:text-[#867d9e] focus:outline-none focus:ring-2 focus:ring-[#2d63e2]"
                    />

                    <div className="flex flex-col sm:flex-row gap-3">
                      <label className="flex-1 text-xs font-bold text-[#231942]">
                        Signed as
                        <input
                          type="text"
                          value={capsule.signedAs}
                          onChange={(e) => onChange({ ...capsule, signedAs: e.target.value })}
                          placeholder="Present me, Dec 2026"
                          className="mt-1 w-full rounded-lg bg-[#f8f6f0] border-2 border-[#231942] px-3 py-2 text-sm text-[#231942]"
                        />
                      </label>
                      <label className="text-xs font-bold text-[#231942]">
                        Open on
                        <input
                          type="date"
                          value={capsule.unlockDate}
                          onChange={(e) => onChange({ ...capsule, unlockDate: e.target.value })}
                          className="mt-1 w-full rounded-lg bg-[#f8f6f0] border-2 border-[#231942] px-3 py-2 text-sm font-stamp text-[#231942]"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t-2 border-[#231942]/15">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#5a5075]">Strip:</span>
                        {(['crimson', 'brass', 'pine', 'cobalt'] as const).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              playSoftTap();
                              onChange({ ...capsule, sealColor: c });
                            }}
                            aria-label={`Select ${c} seal strip`}
                            className={`w-7 h-7 rounded-full border-2 border-[#231942] transition-transform ${
                              capsule.sealColor === c ? 'scale-110 ring-2 ring-[#231942] ring-offset-1' : ''
                            }`}
                            style={{ backgroundColor: STRIP_COLORS[c].bg }}
                          />
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={!capsule.body.trim()}
                        onPointerDown={startHold}
                        onPointerUp={stopHold}
                        onPointerLeave={stopHold}
                        onPointerCancel={stopHold}
                        onClick={() => {
                          if (!holding && capsule.body.trim() && holdProgress === 0) {
                            completeSeal();
                          }
                        }}
                        className="relative overflow-hidden min-h-[44px] px-5 rounded-full font-bold text-sm border-2 border-[#231942] shadow-[3px_3px_0_#231942] disabled:opacity-45 transition-transform active:translate-y-0.5"
                        style={{ backgroundColor: accent.bg, color: accent.fg }}
                      >
                        <span
                          className="absolute inset-y-0 left-0 bg-white/30 transition-none"
                          style={{ width: `${Math.round(holdProgress * 100)}%` }}
                        />
                        <span className="relative z-10 inline-flex items-center gap-2">
                          <Lock className="w-4 h-4" />
                          {holding ? 'Zipping shut…' : 'Zip & Seal'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={confirmEarly}
        title="Tear the strip open early?"
        description="No judgment — you can read your 2027 letter now and zip it right back up whenever you want."
        confirmLabel="Tear open"
        cancelLabel="Keep sealed"
        destructive
        onConfirm={tearOpen}
        onCancel={() => setConfirmEarly(false)}
      />
    </>
  );
}
