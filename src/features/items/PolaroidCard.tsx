// Polaroid / Photo print card with 5 tactile frames, drag/drop/upload photo, and 3D spring flip
// to write private intention captions, tags, and freehand pencil doodles on the back!

import { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, PenLine, Eraser } from 'lucide-react';
import type { PolaroidFrame, PolaroidItem } from '../../domain/board';
import { DoodleCanvas } from '../doodles/DoodleCanvas';
import { playPolaroidFlip, playSoftTap } from '../../audio/foley';

const FRAME_LABELS: Array<{ id: PolaroidFrame; label: string }> = [
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'torn', label: 'Torn' },
  { id: 'film', label: 'Film' },
  { id: 'matte', label: 'Matte' },
  { id: 'stamp', label: 'Stamp' },
];

interface PolaroidCardProps {
  item: PolaroidItem;
  imageUrl: string | null;
  panX: number;
  selected: boolean;
  onUpdate: (patch: Partial<PolaroidItem>) => void;
  onUploadFile: (file: File) => void;
}

export function PolaroidCard({
  item,
  imageUrl,
  panX,
  selected,
  onUpdate,
  onUploadFile,
}: PolaroidCardProps) {
  const [flipped, setFlipped] = useState(false);
  const [doodlingBack, setDoodlingBack] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selected && doodlingBack) setDoodlingBack(false);
  }, [selected, doodlingBack]);

  const toggleFlip = () => {
    playPolaroidFlip(panX);
    setFlipped((f) => !f);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  const addTag = () => {
    const clean = tagDraft.trim().toLowerCase().replace(/^#/, '');
    if (!clean || item.tags.includes(clean) || item.tags.length >= 6) return;
    playSoftTap(panX);
    onUpdate({ tags: [...item.tags, clean] });
    setTagDraft('');
  };

  const frameClass =
    item.frame === 'polaroid'
      ? 'bg-white p-2.5 pb-10 rounded-md border-2 border-[#231942] shadow-[4px_4px_0_#231942]'
      : item.frame === 'torn'
        ? 'bg-[#fff6dc] p-2.5 pb-8 torn-photo-edge border-2 border-[#231942]'
        : item.frame === 'film'
          ? 'bg-[#1b1730] p-3 pb-7 rounded-md border-2 border-[#231942] text-[#faf6ed] shadow-[4px_4px_0_#231942]'
          : item.frame === 'stamp'
            ? 'bg-white p-2.5 pb-8 stamp-perforated rounded-sm'
            : 'bg-white p-2 pb-6 rounded-xl border-2 border-[#231942] shadow-[3px_3px_0_#231942]';

  const photoHeight = Math.round(item.width * 0.92);

  return (
    <div
      className="flip-stage w-full"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
    >
      <div className={`flip-inner relative w-full ${flipped ? 'is-flipped' : ''}`}>
        {/* FRONT FACE */}
        <div className={`flip-face relative paper-grain ${frameClass} ${dragOver ? 'ring-2 ring-[#c89a3f]' : ''}`}>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadFile(f);
              e.target.value = '';
            }}
          />

          <div
            className="relative w-full overflow-hidden rounded-sm bg-[#d7ecfa] border border-[#231942]/30 flex items-center justify-center"
            style={{ height: `${photoHeight}px` }}
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt={item.caption || 'Vision board print'}
                draggable={false}
                className="w-full h-full object-cover select-none"
              />
            ) : (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  playSoftTap(panX);
                  fileRef.current?.click();
                }}
                className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#231942] hover:bg-[#c3e2f7] transition-colors p-3 text-center"
              >
                <ImagePlus className="w-6 h-6" />
                <span className="text-xs font-bold leading-tight">Drop or pick photo</span>
              </button>
            )}

            {imageUrl && selected && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playSoftTap(panX);
                  fileRef.current?.click();
                }}
                className="absolute top-2 right-2 min-h-[34px] px-2.5 rounded-full bg-[#1c1b18]/75 text-[#fbf3e2] text-[11px] font-medium hover:bg-[#1c1b18]"
              >
                Swap
              </button>
            )}
          </div>

          <input
            type="text"
            value={item.caption}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onUpdate({ caption: e.target.value })}
            placeholder="Write a quiet caption…"
            aria-label="Polaroid caption"
            className={`mt-2 w-full bg-transparent text-center font-editorial text-sm focus:outline-none ${
              item.frame === 'film' ? 'text-[#f3e8d2] placeholder:text-[#a69a88]' : 'text-[#2b241c] placeholder:text-[#8f7d65]'
            }`}
          />

          <div className="flex items-center justify-between mt-1">
            <span
              className={`font-stamp text-[10px] tracking-wider uppercase ${
                item.frame === 'film' ? 'text-[#c9b99e]' : 'text-[#7d6c55]'
              }`}
            >
              {item.dateLabel}
            </span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                toggleFlip();
              }}
              aria-label="Flip print to write intention"
              title="Flip over (write intention & doodle)"
              className="min-h-[40px] min-w-[40px] -mr-1.5 -mb-2 inline-flex items-center justify-center rounded-full text-[11px] font-semibold transition-colors hover:bg-black/10"
              style={{ color: item.frame === 'film' ? '#e7c275' : '#6c4f30' }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* BACK FACE (Butter-yellow zine note back with intention, tags & doodle!) */}
        <div
          className="flip-face flip-face-back absolute inset-0 rounded-md bg-[#ffd166] text-[#231942] border-2 border-[#231942] shadow-[4px_4px_0_#231942] p-3 flex flex-col overflow-hidden"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-1 pb-1.5 border-b border-[#231942]/25">
            <span className="font-stamp text-[10px] font-bold uppercase tracking-wider text-[#231942]">
              Back Note · {item.dateLabel}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  playSoftTap(panX);
                  setDoodlingBack((v) => !v);
                }}
                aria-label="Toggle back doodle pencil"
                title="Sketch on the back"
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center ${
                  doodlingBack ? 'bg-[#961e26] text-[#fbf3e2]' : 'hover:bg-black/10 text-[#5c4e3c]'
                }`}
              >
                <PenLine className="w-3.5 h-3.5" />
              </button>
              {item.backDoodles.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap(panX);
                    onUpdate({ backDoodles: [] });
                  }}
                  aria-label="Clear back doodle"
                  title="Clear doodle"
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-black/10 text-[#5c4e3c]"
                >
                  <Eraser className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleFlip}
                aria-label="Flip back to photo front"
                className="w-7 h-7 rounded-full inline-flex items-center justify-center hover:bg-black/10 text-[#5c4e3c]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-0 mt-1.5">
            <textarea
              value={item.backNote}
              onChange={(e) => onUpdate({ backNote: e.target.value })}
              placeholder="Why does this matter in 2027?"
              className="w-full h-full resize-none bg-transparent text-xs leading-relaxed text-[#2b241c] placeholder:text-[#8c7a62] focus:outline-none"
            />
            <DoodleCanvas
              width={Math.max(180, Math.round(item.width))}
              height={Math.max(150, Math.round(photoHeight))}
              strokes={item.backDoodles}
              active={doodlingBack}
              tool="pencil"
              color="#3c342b"
              onChange={(next) => onUpdate({ backDoodles: next })}
              className="absolute inset-0 w-full h-full"
            />
          </div>

          {/* Tags & Frame Picker */}
          <div className="pt-1.5 border-t border-[#dfd0b1] space-y-1.5">
            <div className="flex flex-wrap gap-1">
              {item.tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onUpdate({ tags: item.tags.filter((x) => x !== t) })}
                  className="px-1.5 py-0.5 rounded-full bg-[#e6d7b9] text-[10px] font-medium text-[#4a3c2b] hover:bg-[#d8c39b]"
                  title="Click to remove tag"
                >
                  #{t}
                </button>
              ))}
              {item.tags.length < 6 && (
                <input
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="+tag"
                  className="w-14 bg-transparent text-[10px] text-[#5c4e3c] focus:outline-none"
                />
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto">
              {FRAME_LABELS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    playSoftTap(panX);
                    onUpdate({ frame: f.id });
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${
                    item.frame === f.id
                      ? 'bg-[#1e4a38] text-[#fbf3e2]'
                      : 'bg-[#eadbc0] text-[#5c4e3c]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
