import { useEffect, useState } from 'react';
import { Volume2, VolumeX, Flame, CloudRain, Disc3, Wind } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  type AmbienceTrack,
  type AudioSettings,
  getAudioSettings,
  subscribeAudioSettings,
  updateAudioSettings,
} from '../audio/audioEngine';
import { syncAmbience } from '../audio/ambience';
import { useDialog } from './useDialog';
import { playSoftTap, playStampThump, playPinPopIn } from '../audio/foley';

const TRACKS: Array<{ id: AmbienceTrack; label: string; icon: typeof Flame }> = [
  { id: 'off', label: 'Quiet Room', icon: Wind },
  { id: 'hearth', label: 'Hearth', icon: Flame },
  { id: 'rain', label: 'Rain', icon: CloudRain },
  { id: 'vinyl', label: 'Vinyl', icon: Disc3 },
];

export function SoundPopover() {
  const [open, setOpen] = useState(false);
  const [audio, setAudio] = useState<AudioSettings>(() => getAudioSettings());

  useEffect(() => subscribeAudioSettings(setAudio), []);
  const popoverRef = useDialog<HTMLDivElement>({
    open,
    onClose: () => setOpen(false),
    trapFocus: false,
  });

  const toggleMute = () => {
    const next = updateAudioSettings({ muted: !audio.muted });
    syncAmbience(next.ambienceTrack);
    if (!next.muted) playSoftTap();
  };

  const selectTrack = (track: AmbienceTrack) => {
    const next = updateAudioSettings({ ambienceTrack: track, muted: false });
    syncAmbience(next.ambienceTrack);
    playSoftTap();
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          playSoftTap();
        }}
        aria-expanded={open}
        aria-label="Foley and ambience sound controls"
        className="tool-btn min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold"
        style={{
          background: open ? 'var(--surface-pill-active)' : 'var(--surface-pill-bg)',
          color: open ? 'var(--surface-pill-active-text)' : 'var(--surface-chrome-text)',
        }}
      >
        {audio.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        <span className="hidden xl:inline">Sound</span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
            <motion.div
              ref={popoverRef}
              role="dialog"
              aria-label="Sound Studio"
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="absolute right-0 mt-2 z-50 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl bg-paper text-fg border-2 border-line shadow-hard-5 p-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-line-soft">
                <div>
                  <h3 className="font-editorial text-base font-bold">Foley &amp; Atmosphere</h3>
                  <p className="text-xs text-fg-muted">Procedural Web Audio · Offline</p>
                </div>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-pressed={!audio.muted}
                  aria-label="Sound on"
                  className={`min-h-[36px] px-3 rounded-full text-xs font-bold border-2 border-line transition-colors ${
                    audio.muted
                      ? 'bg-well text-fg-muted'
                      : 'bg-[#46a87e] text-[#14201b]'
                  }`}
                >
                  {audio.muted ? 'Muted' : 'On'}
                </button>
              </div>

              <div className="mt-3 space-y-3">
                <label className="block">
                  <div className="flex justify-between text-xs font-bold text-fg mb-1">
                    <span>Foley Tactile Sounds</span>
                    <span className="font-stamp">{Math.round(audio.foleyVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audio.foleyVolume}
                    onChange={(e) => {
                      updateAudioSettings({ foleyVolume: Number(e.target.value), muted: false });
                    }}
                    onPointerUp={() => playPinPopIn()}
                    className="w-full accent-[#f05a3e]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between text-xs font-bold text-fg mb-1">
                    <span>Ambient Loop</span>
                    <span className="font-stamp">{Math.round(audio.ambienceVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={audio.ambienceVolume}
                    onChange={(e) => {
                      const next = updateAudioSettings({
                        ambienceVolume: Number(e.target.value),
                      });
                      syncAmbience(next.ambienceTrack);
                    }}
                    className="w-full accent-[#2d63e2]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {TRACKS.map((t) => {
                    const Icon = t.icon;
                    const active = audio.ambienceTrack === t.id && !audio.muted;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => selectTrack(t.id)}
                        aria-pressed={active}
                        className={`min-h-[40px] px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border-2 border-line transition-colors ${
                          active
                            ? 'bg-solid text-solid-fg'
                            : 'bg-well text-fg hover:bg-wash'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-line-soft">
                  <button
                    type="button"
                    onClick={() => playStampThump()}
                    className="text-xs font-bold text-fg underline decoration-[#f05a3e] decoration-2 underline-offset-4 min-h-[32px]"
                  >
                    Test stamp pop
                  </button>
                  <span className="text-[11px] text-fg-muted">iOS: check silent switch</span>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
