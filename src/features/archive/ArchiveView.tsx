// Archive & Export Studio: Seasonal Snapshots, self-contained JSON Backup Export/Import,
// Storage Quota Meter, and High-DPI Printable Poster PNG export (A4 / US Letter).

import { useEffect, useRef, useState } from 'react';
import { Camera, Download, History, Printer, RotateCcw, Upload } from 'lucide-react';
import {
  type ActivityEvent,
  ActivityEventSchema,
  type BackupArchive,
  type BoardSnapshot,
  type BoardState,
  TEXT_LIMITS,
  makeId,
} from '../../domain/board';
import { repairBoard, repairSnapshot } from '../../domain/repair';
import { countStampedTiles, isBlankTile } from '../../domain/bingo';
import {
  blobToDataUrl,
  collectMediaIds,
  dataUrlToBlob,
  getStorageEstimate,
  loadMediaEntries,
  putMediaBlob,
} from '../../services/boardStore';
import { type PosterFormat, getPosterLabel } from '../../domain/poster';
import { playSaveChime, playShutterClick, playSoftTap } from '../../audio/foley';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { KeepSafePanel } from './KeepSafePanel';
import { PosterPreview } from './PosterPreview';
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
  onBackupExported: () => void;
  isProtected: boolean;
  lastBackupAt: string | null;
  onAskToKeep: () => Promise<boolean>;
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

interface BackupContents {
  exportedAt: string;
  board: BoardState;
  snapshots: BoardSnapshot[];
  events: ActivityEvent[];
  media: Record<string, unknown>;
}

/** Reads a backup leniently: one damaged entry must not make a whole backup useless. */
function readBackup(json: unknown): BackupContents | null {
  if (typeof json !== 'object' || json === null) return null;
  const raw = json as Partial<Record<keyof BackupArchive, unknown>>;
  if (raw.format !== 'make-it-possible-backup' || raw.version !== 1) return null;
  const board = repairBoard(raw.board);
  if (!board) return null;
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  return {
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    board: board.board,
    snapshots: list(raw.snapshots)
      .map(repairSnapshot)
      .filter((s): s is BoardSnapshot => s !== null),
    events: list(raw.activityLog).flatMap((e) => {
      const parsed = ActivityEventSchema.safeParse(e);
      return parsed.success ? [parsed.data] : [];
    }),
    media: typeof raw.media === 'object' && raw.media !== null ? { ...raw.media } : {},
  };
}

function formatDay(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'an earlier day' : date.toLocaleDateString();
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
  onBackupExported,
  isProtected,
  lastBackupAt,
  onAskToKeep,
  onNotify,
}: ArchiveViewProps) {
  const [snapLabel, setSnapLabel] = useState('Early 2027 Starting Wall');
  const [snapSeason, setSnapSeason] = useState<BoardSnapshot['season']>('Winter');
  const [posterFormat, setPosterFormat] = useState<PosterFormat>('a4');
  const [exportingPoster, setExportingPoster] = useState(false);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [storage, setStorage] = useState<{ usedMB: number; quotaMB: number } | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<BoardSnapshot | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupContents | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getStorageEstimate().then(setStorage);
  }, [board.updatedAt, snapshots.length]);

  const handleCreateSnapshot = () => {
    const label = snapLabel.trim().slice(0, TEXT_LIMITS.snapshotLabel) || `${snapSeason} 2027`;
    const snap: BoardSnapshot = {
      id: makeId('snap'),
      label,
      season: snapSeason,
      createdAt: new Date().toISOString(),
      itemCount: board.bingo.tiles.length,
      stampedBingoCount: countStampedTiles(board.bingo.tiles),
      board: structuredClone(board),
    };
    playSaveChime();
    onSaveSnapshot(snap);
    onNotify(`Snapshot saved: ${label}`);
  };

  const handleExportPoster = async () => {
    setExportingPoster(true);
    try {
      const { exportBoardPoster } = await import('../../services/posterExport');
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
      const mediaEntries = await loadMediaEntries(collectMediaIds(board, snapshots));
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
      const blob = new Blob([JSON.stringify(archive)], { type: 'application/json' });
      playSaveChime();
      triggerDownload(blob, `make-it-possible-2027-backup.mip2027.json`);
      onBackupExported();
      onNotify('Full backup archive exported (board + photos + snapshots).');
    } catch {
      onNotify('Could not generate backup archive.');
    } finally {
      setExportingBackup(false);
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const contents = readBackup(JSON.parse(await file.text()));
      if (contents) setPendingImport(contents);
      else onNotify('That is not a Make it POSSIBLE! backup file.');
    } catch {
      onNotify('Could not read that backup file.');
    }
  };

  const handleConfirmImport = async (backup: BackupContents) => {
    setPendingImport(null);
    try {
      for (const [mediaId, dataUrl] of Object.entries(backup.media)) {
        const blob = typeof dataUrl === 'string' ? await dataUrlToBlob(dataUrl) : null;
        if (blob) await putMediaBlob(mediaId, blob);
      }
      playSaveChime();
      onImportBackup(backup.board, backup.snapshots, backup.events);
      onNotify('Backup restored safely!');
    } catch {
      onNotify('Could not store the photos from that backup. Your board was not changed.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-3 sm:px-6 pt-5 pb-10 sm:py-10 space-y-6">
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
        <section className="rounded-2xl bg-paper text-fg border-2 border-line shadow-hard-5 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center gap-2 text-[#f05a3e]">
            <Printer className="w-5 h-5" />
            <h2 className="font-editorial text-xl font-bold text-fg">Printable Poster PNG</h2>
          </div>
          <p className="text-sm text-fg-muted mt-1.5 leading-relaxed">
            Turn your Vision Board, with its photos, goals, and Done stamps, into a crisp print-ready poster.
          </p>

          <div className="mt-4 mb-4 flex gap-2">
            {(['a4', 'letter'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => {
                  playSoftTap();
                  setPosterFormat(fmt);
                }}
                aria-pressed={posterFormat === fmt}
                className={`flex-1 min-h-[44px] rounded-lg border-2 border-line text-xs font-bold transition-colors ${
                  posterFormat === fmt
                    ? 'bg-solid text-solid-fg'
                    : 'bg-well text-fg hover:bg-wash'
                }`}
              >
                {getPosterLabel(fmt)}
              </button>
            ))}
          </div>

          <PosterPreview bingo={board.bingo} format={posterFormat} />

          <button
            type="button"
            disabled={exportingPoster}
            onClick={() => void handleExportPoster()}
            className="w-full min-h-[46px] rounded-lg bg-coral-deep hover:bg-coral-deeper text-white border-2 border-[#231942] shadow-hard-3 font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <Camera className="w-4 h-4" />
            <span>{exportingPoster ? 'Developing poster…' : `Export ${posterFormat.toUpperCase()} Poster`}</span>
          </button>
        </section>

        <section className="rounded-2xl bg-paper text-fg border-2 border-line shadow-hard-5 p-5 sm:p-6 flex flex-col">
          <div className="flex items-center gap-2 text-cobalt">
            <Download className="w-5 h-5" />
            <h2 className="font-editorial text-xl font-bold text-fg">Self-Contained Backup</h2>
          </div>
          <p className="text-sm text-fg-muted mt-1.5 leading-relaxed">
            Saves your board, embedded compressed photos, goals, Time Capsule, and snapshots into one private JSON archive.
          </p>

          <div className="mt-4 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              disabled={exportingBackup}
              onClick={() => void handleExportBackup()}
              className="flex-1 min-h-[46px] rounded-lg bg-[#2d63e2] hover:bg-[#214ec0] text-white border-2 border-[#231942] shadow-hard-3 font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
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
              className="flex-1 min-h-[46px] rounded-lg bg-well hover:bg-wash text-fg border-2 border-line font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>Import Backup</span>
            </button>
          </div>

          <KeepSafePanel
            isProtected={isProtected}
            lastBackup={lastBackupAt ? formatDay(lastBackupAt) : null}
            storage={storage}
            onAskToKeep={onAskToKeep}
            onNotify={onNotify}
          />
        </section>
      </div>

      {/* Seasonal Snapshot Archive */}
      <section className="rounded-2xl bg-paper text-fg border-2 border-line shadow-hard-5 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#46a87e]" />
          <h2 className="font-editorial text-xl font-bold">Seasonal Snapshot Archive</h2>
        </div>
        <p className="text-sm text-fg-muted mt-1">
          Capture checkpoints across 2027 so you can look back at how your vision evolved.
        </p>

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={snapLabel}
            onChange={(e) => setSnapLabel(e.target.value)}
            maxLength={TEXT_LIMITS.snapshotLabel}
            aria-label="Snapshot name"
            placeholder="Checkpoint name (e.g. Spring Reset)"
            className="flex-1 min-h-[44px] rounded-lg bg-well border-2 border-line px-3 text-sm font-medium field"
          />
          <select
            value={snapSeason}
            onChange={(e) => setSnapSeason(e.target.value as BoardSnapshot['season'])}
            aria-label="Snapshot season"
            className="min-h-[44px] rounded-lg bg-well border-2 border-line px-3 text-sm font-bold field"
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
            className="min-h-[44px] px-4 rounded-lg bg-[#46a87e] hover:bg-[#3a926c] text-[#14201b] border-2 border-[#231942] shadow-hard-2 text-sm font-bold"
          >
            Save Snapshot
          </button>
        </div>

        <div className="mt-5 space-y-2.5">
          {snapshots.length === 0 ? (
            <p className="text-sm text-fg-muted px-4 py-6 text-center rounded-xl border-2 border-dashed border-line-soft">
              No snapshots yet. Name your first checkpoint above and save where 2027 begins.
            </p>
          ) : (
            snapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-well border-2 border-line px-4 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-stamp text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#ffd166] text-[#231942] border border-[#231942]">
                      {snap.season}
                    </span>
                    <span className="font-editorial font-bold text-base">{snap.label}</span>
                  </div>
                  <p className="text-xs text-fg-muted font-stamp mt-0.5">
                    {new Date(snap.createdAt).toLocaleDateString()} · {snap.board.bingo.tiles.filter((t) => !isBlankTile(t)).length} goals ·{' '}
                    {snap.stampedBingoCount} done
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTap();
                    setRestoreTarget(snap);
                  }}
                  aria-label={`Restore ${snap.label}`}
                  className="min-h-[38px] px-3 rounded-lg bg-paper border-2 border-line text-xs font-bold text-fg hover:bg-wash inline-flex items-center gap-1.5 self-start sm:self-center"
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
        description="Your live board will switch back to this saved checkpoint. Consider saving a fresh snapshot of your current board first."
        confirmLabel="Restore"
        cancelLabel="Keep current board"
        onConfirm={() => {
          if (restoreTarget) {
            onRestoreSnapshot(restoreTarget);
            onNotify(`Restored: ${restoreTarget.label}`);
          }
          setRestoreTarget(null);
        }}
        onCancel={() => setRestoreTarget(null)}
      />

      <ConfirmDialog
        open={pendingImport !== null}
        title="Replace everything with this backup?"
        description={`Your board, snapshots, and history will be replaced by the backup from ${formatDay(pendingImport?.exportedAt ?? '')}. Undo brings back the board, but not the snapshots or history.`}
        confirmLabel="Import backup"
        destructive
        onConfirm={() => {
          if (pendingImport) void handleConfirmImport(pendingImport);
        }}
        onCancel={() => setPendingImport(null)}
      />
    </div>
  );
}
