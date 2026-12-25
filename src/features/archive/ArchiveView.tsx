// Archive & Export Studio: Seasonal Snapshots, self-contained JSON Backup Export/Import,
// Storage Quota Meter, and High-DPI Printable Poster PNG export (A4 / US Letter).

import { useEffect, useRef, useState } from 'react';
import { Camera, Download, HardDrive, History, Printer, RotateCcw, Upload } from 'lucide-react';
import {
  type ActivityEvent,
  BackupArchiveSchema,
  type BackupArchive,
  type BoardSnapshot,
  type BoardState,
  makeId,
} from '../../domain/board';
import { countStampedTiles } from '../../domain/bingo';
import {
  blobToDataUrl,
  dataUrlToBlob,
  getStorageEstimate,
  listMediaEntries,
  putMediaBlob,
} from '../../services/boardStore';
import { type PosterFormat, exportBoardPoster, getPosterLabel } from '../../services/posterExport';
import { playSaveChime, playShutterClick, playSoftTap } from '../../audio/foley';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { YearLogPanel } from './YearLogPanel';

interface ArchiveViewProps {
  board: BoardState;
  events: ActivityEvent[];
  snapshots: BoardSnapshot[];
  linkedFileName: string | null;
  syncStatus: 'idle' | 'synced' | 'needs-permission';
  onLinkFile: () => void;
  onClearLog: () => void;
  onSaveSnapshot: (snap: BoardSnapshot) => void;
  onRestoreSnapshot: (snap: BoardSnapshot) => void;
  onImportBackup: (board: BoardState, snapshots: BoardSnapshot[], events: ActivityEvent[]) => void;
  onNotify: (msg: string) => void;
}

const SEASONS: Array<BoardSnapshot['season']> = ['Winter', 'Spring', 'Summer', 'Autumn', 'Milestone'];

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ArchiveView({
  board,
  events,
  snapshots,
  linkedFileName,
  syncStatus,
  onLinkFile,
  onClearLog,
  onSaveSnapshot,
  onRestoreSnapshot,
  onImportBackup,
  onNotify,
}: ArchiveViewProps) {
  const [snapLabel, setSnapLabel] = useState('Early 2027 Starting Wall');
  const [snapSeason, setSnapSeason] = useState<BoardSnapshot['season']>('Winter');
  const [posterFormat, setPosterFormat] = useState<PosterFormat>('a4');
  const [exportingPoster, setExportingPoster] = useState(false);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [storage, setStorage] = useState<{ usedMB: number; quotaMB: number } | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BoardSnapshot | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getStorageEstimate().then(setStorage);
  }, [board.updatedAt, snapshots.length]);

  const handleCreateSnapshot = () => {
    const label = snapLabel.trim() || `${snapSeason} 2027`;
    const snap: BoardSnapshot = {
      id: makeId('snap'),
      label,
      season: snapSeason,
      createdAt: new Date().toISOString(),
      itemCount: board.items.length,
      stampedBingoCount: countStampedTiles(board.bingo.tiles),
      board: JSON.parse(JSON.stringify(board)) as BoardState,
    };
    playSaveChime();
    onSaveSnapshot(snap);
    onNotify(`Snapshot saved: ${label}`);
  };

  const handleExportPoster = async () => {
    setExportingPoster(true);
    try {
      const res = await exportBoardPoster(board, posterFormat);
      playShutterClick();
      triggerDownload(res.blob, `make-it-possible-2027-${posterFormat}-${res.dpi}dpi.png`);
      onNotify(
        res.dpi === 300
          ? `Printable ${posterFormat.toUpperCase()} poster saved (300 DPI).`
          : `Saved at 150 DPI fallback to stay within device memory.`,
      );
    } catch {
      onNotify('Could not export poster PNG in this browser.');
    } finally {
      setExportingPoster(false);
    }
  };

  const handleExportBackup = async () => {
    setExportingBackup(true);
    try {
      const mediaEntries = await listMediaEntries();
      const media: Record<string, string> = {};
      for (const entry of mediaEntries) {
        media[entry.id] = await blobToDataUrl(entry.blob);
      }
      const archive: BackupArchive = {
        format: 'make-it-possible-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        board,
        snapshots,
        activityLog: events,
        media,
      };
      const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
      playSaveChime();
      triggerDownload(blob, `make-it-possible-2027-backup.mip2027.json`);
      onNotify('Full backup archive exported (board + photos + snapshots).');
    } catch {
      onNotify('Could not generate backup archive.');
    } finally {
      setExportingBackup(false);
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const json: unknown = JSON.parse(text);
      const parsed = BackupArchiveSchema.safeParse(json);
      if (!parsed.success) {
        onNotify('That backup file did not pass validation.');
        return;
      }
      for (const [mediaId, dataUrl] of Object.entries(parsed.data.media)) {
        const blob = await dataUrlToBlob(dataUrl);
        if (blob) await putMediaBlob(mediaId, blob);
      }
      playSaveChime();
      onImportBackup(parsed.data.board, parsed.data.snapshots, parsed.data.activityLog ?? []);
      onNotify('Backup restored safely!');
    } catch {
      onNotify('Could not read that backup file.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10 space-y-6">
      {/* Living YEAR_LOG_2027.md tucked cleanly at the top of Archive */}
      <YearLogPanel
        board={board}
        events={events}
        linkedFileName={linkedFileName}
        syncStatus={syncStatus}
        onLinkFile={onLinkFile}
        onClearLog={onClearLog}
        onNotify={onNotify}
      />

      {/* Poster PNG + Full Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white text-[#231942] border-2 border-[#231942] shadow-[5px_5px_0_#231942] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[#f05a3e]">
            <Printer className="w-5 h-5" />
            <h2 className="font-editorial text-xl font-bold text-[#231942]">Printable Poster PNG</h2>
          </div>
          <p className="text-sm text-[#5a5075] mt-1.5 leading-relaxed">
            Render your live 2027 wall, connector lines, quotes, Polaroids, and doodles into a crisp print-ready poster.
          </p>

          <div className="mt-4 flex gap-2">
            {(['a4', 'letter'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => {
                  playSoftTap();
                  setPosterFormat(fmt);
                }}
                className={`flex-1 min-h-[44px] rounded-lg border-2 border-[#231942] text-xs font-bold transition-colors ${
                  posterFormat === fmt
                    ? 'bg-[#231942] text-[#ffd166]'
                    : 'bg-[#f8f6f0] text-[#231942] hover:bg-[#ffd166]/40'
                }`}
              >
                {getPosterLabel(fmt)}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={exportingPoster}
            onClick={() => void handleExportPoster()}
            className="mt-4 w-full min-h-[46px] rounded-lg bg-[#f05a3e] hover:bg-[#d9482d] text-white border-2 border-[#231942] shadow-[3px_3px_0_#231942] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Camera className="w-4 h-4" />
            <span>{exportingPoster ? 'Developing poster…' : `Export ${posterFormat.toUpperCase()} Poster`}</span>
          </button>
        </section>

        <section className="rounded-2xl bg-white text-[#231942] border-2 border-[#231942] shadow-[5px_5px_0_#231942] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[#2d63e2]">
            <Download className="w-5 h-5" />
            <h2 className="font-editorial text-xl font-bold text-[#231942]">Self-Contained Backup</h2>
          </div>
          <p className="text-sm text-[#5a5075] mt-1.5 leading-relaxed">
            Saves your board, embedded compressed photos, Bingo sheet, Time Capsule, and snapshots into one private JSON archive.
          </p>

          <div className="mt-4 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={exportingBackup}
              onClick={() => void handleExportBackup()}
              className="flex-1 min-h-[46px] rounded-lg bg-[#2d63e2] hover:bg-[#214ec0] text-white border-2 border-[#231942] shadow-[3px_3px_0_#231942] font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>{exportingBackup ? 'Packing…' : 'Export Backup'}</span>
            </button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                importRef.current?.click();
              }}
              className="flex-1 min-h-[46px] rounded-lg bg-[#f8f6f0] hover:bg-[#ffd166] text-[#231942] border-2 border-[#231942] font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Import Backup</span>
            </button>
          </div>

          {storage && (
            <div className="mt-3 pt-3 border-t border-[#231942]/15 flex items-center gap-2 text-xs text-[#5a5075]">
              <HardDrive className="w-3.5 h-3.5" />
              <span className="font-stamp font-semibold">
                Local browser storage: {storage.usedMB} MB / {storage.quotaMB} MB
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Seasonal Snapshot Archive */}
      <section className="rounded-2xl bg-white text-[#231942] border-2 border-[#231942] shadow-[5px_5px_0_#231942] p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#46a87e]" />
          <h2 className="font-editorial text-xl font-bold">Seasonal Snapshot Archive</h2>
        </div>
        <p className="text-sm text-[#5a5075] mt-1">
          Capture checkpoints across 2027 so you can look back at how your vision evolved.
        </p>

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={snapLabel}
            onChange={(e) => setSnapLabel(e.target.value)}
            placeholder="Checkpoint name (e.g. Spring Reset)"
            className="flex-1 min-h-[44px] rounded-lg bg-[#f8f6f0] border-2 border-[#231942] px-3 text-sm font-medium"
          />
          <select
            value={snapSeason}
            onChange={(e) => setSnapSeason(e.target.value as BoardSnapshot['season'])}
            className="min-h-[44px] rounded-lg bg-[#f8f6f0] border-2 border-[#231942] px-3 text-sm font-bold"
          >
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleCreateSnapshot}
            className="min-h-[44px] px-4 rounded-lg bg-[#46a87e] hover:bg-[#3a926c] text-[#14201b] border-2 border-[#231942] shadow-[2px_2px_0_#231942] text-sm font-bold"
          >
            Save Snapshot
          </button>
        </div>

        <div className="mt-5 space-y-2.5">
          {snapshots.length === 0 ? (
            <p className="text-sm italic text-[#5a5075] py-4 text-center">
              No snapshots saved yet. Capture your starting wall for 2027!
            </p>
          ) : (
            snapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-[#f8f6f0] border-2 border-[#231942] px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-stamp text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#ffd166] text-[#231942] border border-[#231942]">
                      {snap.season}
                    </span>
                    <span className="font-editorial font-bold text-base">{snap.label}</span>
                  </div>
                  <p className="text-xs text-[#5a5075] font-stamp mt-0.5">
                    {new Date(snap.createdAt).toLocaleDateString()} · {snap.itemCount} items ·{' '}
                    {snap.stampedBingoCount} Bingo stamped
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setRestoreTarget(snap);
                  }}
                  className="min-h-[38px] px-3 rounded-lg bg-white border-2 border-[#231942] text-xs font-bold text-[#231942] hover:bg-[#ffd166] inline-flex items-center gap-1.5 self-start sm:self-center"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore</span>
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <ConfirmDialog
        open={restoreTarget !== null}
        title="Restore this snapshot?"
        description="Your live board will switch back to this saved checkpoint. Consider saving a fresh snapshot of your current wall first."
        confirmLabel="Restore snapshot"
        onConfirm={() => {
          if (restoreTarget) {
            onRestoreSnapshot(restoreTarget);
            onNotify(`Restored: ${restoreTarget.label}`);
          }
          setRestoreTarget(null);
        }}
        onCancel={() => setRestoreTarget(null)}
      />
    </div>
  );
}
