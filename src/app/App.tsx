import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { MotionConfig, AnimatePresence, motion, useIsPresent } from 'motion/react';
import {
  Archive,
  Grid3X3,
  HelpCircle,
  Layers,
  Lightbulb,
  Mail,
  Palette,
  Redo2,
  Undo2,
} from 'lucide-react';
import {
  type ActivityArea,
  type ActivityEvent,
  type BingoCard,
  type BingoTile,
  type BoardSnapshot,
  type BoardState,
  type MindMapState,
  type SurfaceId,
  SURFACE_OPTIONS,
  createStarterBoard,
  makeId,
} from '../domain/board';
import { type EditOptions, createHistory, historyReducer } from '../domain/history';
import { appendActivityEvent, generateYearLogMarkdown } from '../domain/yearLog';
import {
  loadActivityLog,
  loadBoardState,
  loadMarkdownHandle,
  loadSnapshots,
  putMediaBlob,
  saveActivityLog,
  saveBoardState,
  saveMarkdownHandle,
  saveSnapshots,
  stashClosingBoard,
} from '../services/boardStore';
import {
  type LocalMarkdownHandle,
  pickAndLinkMarkdownFile,
  reconnectMarkdownFile,
  writeMarkdownToHandle,
} from '../services/localMarkdownSync';
import { processUploadedPhoto } from '../services/imagePipeline';
import { attachAudioUnlock } from '../audio/audioEngine';
import { syncAmbience } from '../audio/ambience';
import {
  playLightSwitch,
  playPaperSettle,
  playPinPopIn,
  playPinPullOut,
  playSoftTap,
  playSurfaceSwitch,
  playUndoRustle,
} from '../audio/foley';
import { isDialogOpen, useDialog } from '../components/useDialog';
import { BackupReminder } from '../components/BackupReminder';
import { SoundPopover } from '../components/SoundPopover';
import { PageGuideModal } from '../components/PageGuideModal';
import { StringLights } from '../features/board/StringLights';
import { WeeklyDeskPanel } from '../features/weekly/WeeklyDeskPanel';
import { MindMapCanvas } from '../features/mindmap/MindMapCanvas';
import { createCategoryNode, createNoteNode } from '../domain/mindMapHelpers';
import { BingoView } from '../features/bingo/BingoView';
import { CompletionJournalModal } from '../features/bingo/CompletionJournalModal';
import { ArchiveView } from '../features/archive/ArchiveView';
import { TimeCapsuleModal } from '../features/time-capsule/TimeCapsuleModal';
import { useAutosave } from './useAutosave';
import { usePhotoUrls } from './usePhotoUrls';
import { useSafekeeping } from './useSafekeeping';
import { useTabSync } from './useTabSync';

type ViewTab = 'bingo' | 'wall' | 'archive';

// The curtain's props freeze once it starts leaving, so its bulbs light on exit instead
function ArrivalLights() {
  const isPresent = useIsPresent();
  return <StringLights on={!isPresent} isNight />;
}

export function App() {
  const [history, dispatch] = useReducer(historyReducer, undefined, () =>
    createHistory(createStarterBoard()),
  );
  const board = history.present;
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  // Stays false when storage cannot be read, so that saving never replaces what is there.
  const [canSave, setCanSave] = useState(false);
  const [snapshots, setSnapshots] = useState<BoardSnapshot[]>([]);
  const { mediaUrls, addPhoto } = usePhotoUrls(board.bingo.tiles);
  const [view, setView] = useState<ViewTab>('bingo');
  const [activeWordFilter, setActiveWordFilter] = useState<string | null>(null);
  const [journalTile, setJournalTile] = useState<BingoTile | null>(null);
  const [showSurfaceMenu, setShowSurfaceMenu] = useState(false);
  const [showCapsule, setShowCapsule] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [lightsOn, setLightsOn] = useState(false);
  const [arrivalDismissed, setArrivalDismissed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mdHandle, setMdHandle] = useState<LocalMarkdownHandle | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'synced' | 'needs-permission'>('idle');

  const mdSyncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastLightSurfaceRef = useRef<SurfaceId>('newsprint');

  const notify = useCallback((msg: string, durationMs = 2600) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), durationMs);
  }, []);

  const logEvent = useCallback(
    (area: ActivityArea, summary: string, dedupeKey?: string) => {
      setEvents((prev) => appendActivityEvent(prev, area, summary, dedupeKey));
    },
    [],
  );

  // Wake Web Audio cleanly on first user gesture
  useEffect(() => {
    attachAudioUnlock();
    const wakeAmbience = () => syncAmbience();
    window.addEventListener('pointerdown', wakeAmbience, { once: true, passive: true });
    window.addEventListener('keydown', wakeAmbience, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', wakeAmbience);
      window.removeEventListener('keydown', wakeAmbience);
    };
  }, []);

  // A photo dropped beside a square must not make the browser leave the page to open it
  useEffect(() => {
    const keepPage = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    window.addEventListener('dragover', keepPage);
    window.addEventListener('drop', keepPage);
    return () => {
      window.removeEventListener('dragover', keepPage);
      window.removeEventListener('drop', keepPage);
    };
  }, []);

  const handleSaveError = useCallback(() => {
    notify('Could not save. Browser storage may be full. Export a backup in Archive.', 8000);
  }, [notify]);

  const announceSaveRef = useRef<() => void>(() => {});
  const handleSaved = useCallback(() => announceSaveRef.current(), []);
  const boardSave = useAutosave({
    value: board,
    save: saveBoardState,
    onPageClose: stashClosingBoard,
    enabled: canSave,
    onSaved: handleSaved,
    onError: handleSaveError,
  });
  const eventsSave = useAutosave({
    value: events,
    save: saveActivityLog,
    enabled: canSave,
    onSaved: handleSaved,
    onError: handleSaveError,
  });
  const snapshotsSave = useAutosave({
    value: snapshots,
    save: saveSnapshots,
    enabled: canSave,
    delayMs: 0,
    onSaved: handleSaved,
    onError: handleSaveError,
  });

  const loadSavedData = useCallback(
    async (isStillWanted: () => boolean) => {
      const [loaded, loadedSnaps, loadedEvents] = await Promise.all([
        loadBoardState(),
        loadSnapshots(),
        loadActivityLog(),
      ]);
      if (!isStillWanted()) return;
      if (loaded.status === 'ok') boardSave.markSaved(loaded.board);
      snapshotsSave.markSaved(loadedSnaps);
      eventsSave.markSaved(loadedEvents);
      dispatch({ type: 'load', board: loaded.board });
      setSnapshots(loadedSnaps);
      setEvents(loadedEvents);
      setCanSave(loaded.status !== 'unavailable');
      if (loaded.status === 'unavailable') {
        notify('This browser is blocking storage, so changes will not be kept.', 8000);
      } else if (loaded.status === 'repaired') {
        notify('Part of your saved board was damaged and has been repaired.', 8000);
      }
    },
    // The three autosave objects only hold stable callbacks.
    [boardSave.markSaved, eventsSave.markSaved, snapshotsSave.markSaved, notify], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    let active = true;
    void loadSavedData(() => active);
    void loadMarkdownHandle().then((handle) => {
      if (active && handle) setMdHandle(handle);
    });
    return () => {
      active = false;
    };
  }, [loadSavedData]);

  const announceSave = useTabSync(() => {
    const isIdle = () =>
      !boardSave.hasUnsavedChanges() &&
      !eventsSave.hasUnsavedChanges() &&
      !snapshotsSave.hasUnsavedChanges();
    if (isIdle()) void loadSavedData(isIdle);
  });
  useEffect(() => {
    announceSaveRef.current = announceSave;
  }, [announceSave]);

  useEffect(() => {
    document.documentElement.setAttribute('data-surface', board.surface);
    // Phone browsers color their own bars to match the edition
    const chrome = getComputedStyle(document.documentElement).getPropertyValue('--surface-chrome').trim();
    if (chrome) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', chrome);
  }, [board.surface]);

  // Optional Chrome/Edge local .md auto-sync
  useEffect(() => {
    if (!canSave || !mdHandle) return;
    if (mdSyncTimerRef.current) window.clearTimeout(mdSyncTimerRef.current);
    mdSyncTimerRef.current = window.setTimeout(() => {
      const md = generateYearLogMarkdown(board, events);
      void writeMarkdownToHandle(mdHandle, md).then((res) => {
        setSyncStatus(res.ok ? 'synced' : res.needsPermission ? 'needs-permission' : 'idle');
      });
    }, 1200);
    return () => {
      if (mdSyncTimerRef.current) window.clearTimeout(mdSyncTimerRef.current);
    };
  }, [board, events, mdHandle, canSave]);

  const safekeeping = useSafekeeping(canSave, board.updatedAt);
  const { noteEdit } = safekeeping;

  const editBoard = useCallback(
    (update: (prev: BoardState) => BoardState, options: EditOptions = {}) => {
      dispatch({ type: 'edit', update, options, at: Date.now() });
      noteEdit();
    },
    [noteEdit],
  );

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    playUndoRustle();
    dispatch({ type: 'undo', at: Date.now() });
  }, [canUndo]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    playUndoRustle();
    dispatch({ type: 'redo', at: Date.now() });
  }, [canRedo]);

  // Global Undo/Redo keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || isDialogOpen()) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, handleRedo]);

  const mindMapWords = useMemo(
    () => board.mindMap.nodes.filter((n) => n.kind === 'category'),
    [board.mindMap.nodes],
  );

  const goalCountsByWord = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tile of board.bingo.tiles) {
      for (const wid of tile.wordIds) {
        counts[wid] = (counts[wid] ?? 0) + 1;
      }
    }
    return counts;
  }, [board.bingo.tiles]);

  // A word can disappear through undo while it is still the active filter
  const wordFilter = mindMapWords.some((w) => w.id === activeWordFilter) ? activeWordFilter : null;

  const patchTile = useCallback(
    (tileId: string, patch: Partial<BingoTile>) => {
      editBoard(
        (prev) => ({
          ...prev,
          bingo: {
            ...prev.bingo,
            tiles: prev.bingo.tiles.map((t) => (t.id === tileId ? { ...t, ...patch } : t)),
          },
        }),
        { undoable: true },
      );
    },
    [editBoard],
  );

  const goalLabel = (tileId: string) =>
    board.bingo.tiles.find((t) => t.id === tileId)?.label ?? 'goal';

  const handleUploadTilePhoto = async (tileId: string, file: File) => {
    const label = goalLabel(tileId);
    const res = await processUploadedPhoto(file);
    if (!res.ok) {
      notify(res.error, 5000);
      return;
    }
    const mediaId = makeId('img');
    try {
      await putMediaBlob(mediaId, res.blob);
    } catch {
      notify('Could not save that photo. Browser storage may be full.', 6000);
      return;
    }
    addPhoto(mediaId, res.blob);
    playPinPopIn();
    patchTile(tileId, { mediaId, mediaPosX: 50, mediaPosY: 50, mediaZoom: 1 });
    logEvent('photo', `Added photo to goal "${label}"`);
    notify('Photo added to goal tile! ✦');
  };

  const handleRemoveTilePhoto = (tileId: string) => {
    patchTile(tileId, { mediaId: null });
    logEvent('photo', `Removed photo from goal "${goalLabel(tileId)}"`);
    notify('Photo cleared from tile.');
  };

  const handleSaveJournal = (tileId: string, prompt: string, entry: string) => {
    const label = goalLabel(tileId);
    patchTile(tileId, {
      completionJournal: { prompt, entry, completedAt: new Date().toISOString() },
    });
    logEvent(
      'journal',
      entry
        ? `Reflected on completing "${label}": "${entry.slice(0, 120)}"`
        : `Completed "${label}" (skipped reflection)`,
    );
    notify('Reflection saved to YEAR_LOG_2027.md! ✦');
  };

  const handleMindMapChange = (mindMap: MindMapState, coalesceKey?: string) => {
    editBoard((prev) => ({ ...prev, mindMap }), { undoable: true, coalesceKey });
  };

  const handleAddWord = (label: string, color: string) => {
    playPinPopIn();
    editBoard((prev) => ({ ...prev, mindMap: createCategoryNode(prev.mindMap, label, color) }), {
      undoable: true,
    });
    logEvent('mind-map', `Added mind-map word "${label}"`);
    notify(`Added "${label}" to Mind Map.`);
  };

  const handleRemoveWord = (wordId: string, label: string) => {
    playPinPullOut();
    const untag = (t: BingoTile): BingoTile =>
      t.wordIds.includes(wordId) ? { ...t, wordIds: t.wordIds.filter((id) => id !== wordId) } : t;
    editBoard(
      (prev) => {
        const removedIds = new Set([
          wordId,
          ...prev.mindMap.nodes.filter((n) => n.parentId === wordId).map((n) => n.id),
        ]);
        return {
          ...prev,
          mindMap: {
            nodes: prev.mindMap.nodes.filter((n) => !removedIds.has(n.id)),
            edges: prev.mindMap.edges.filter(
              (e) => !removedIds.has(e.fromId) && !removedIds.has(e.toId),
            ),
          },
          bingo: {
            ...prev.bingo,
            tiles: prev.bingo.tiles.map(untag),
            parkedTiles: prev.bingo.parkedTiles.map(untag),
          },
          weeklyHabits: prev.weeklyHabits.map((h) =>
            h.wordId === wordId ? { ...h, wordId: null } : h,
          ),
        };
      },
      { undoable: true },
    );
    logEvent('mind-map', `Removed word "${label}" (and its attached notes)`);
    notify(`Removed "${label}". Press Ctrl/Cmd+Z to undo.`);
  };

  const handleAddNote = (parentId: string, parentLabel: string) => {
    playPaperSettle();
    editBoard((prev) => ({ ...prev, mindMap: createNoteNode(prev.mindMap, parentId) }), {
      undoable: true,
    });
    logEvent('mind-map', `Added a reminder note connected to "${parentLabel}"`);
  };

  const handleBingoChange = (bingo: BingoCard, coalesceKey?: string) => {
    if (bingo.size !== board.bingo.size) {
      logEvent('vision-board', `Resized Vision Board to ${bingo.size}×${bingo.size}`);
      const tucked = bingo.parkedTiles.length - board.bingo.parkedTiles.length;
      if (tucked > 0) {
        notify(`${tucked} goals tucked away. A bigger grid brings them back.`, 5000);
      }
    }
    editBoard((prev) => ({ ...prev, bingo }), { undoable: true, coalesceKey });
  };

  const handleSelectSurface = (surface: SurfaceId) => {
    playSurfaceSwitch();
    if (surface !== 'night') lastLightSurfaceRef.current = surface;
    else if (board.surface !== 'night') lastLightSurfaceRef.current = board.surface;
    editBoard((prev) => ({ ...prev, surface }));
    logEvent('system', `Switched board edition to ${surface}`, 'surface');
    setShowSurfaceMenu(false);
  };

  const handleSaveSnapshot = (snap: BoardSnapshot) => {
    setSnapshots((prev) => [snap, ...prev]);
    logEvent('system', `Saved snapshot "${snap.label}" (${snap.season})`);
  };

  const handleRestoreSnapshot = (snap: BoardSnapshot) => {
    playPaperSettle();
    editBoard(() => snap.board, { undoable: true, wholeBoard: true });
    logEvent('system', `Restored snapshot "${snap.label}"`);
    setView('bingo');
  };

  const handleImportBackup = (
    importedBoard: BoardState,
    importedSnaps: BoardSnapshot[],
    importedEvents: ActivityEvent[],
  ) => {
    editBoard(() => importedBoard, { undoable: true, wholeBoard: true });
    setSnapshots(importedSnaps);
    setEvents(importedEvents);
  };

  const handleLinkMarkdownFile = async () => {
    const md = generateYearLogMarkdown(board, events);
    if (mdHandle && syncStatus === 'needs-permission' && (await reconnectMarkdownFile(mdHandle))) {
      const res = await writeMarkdownToHandle(mdHandle, md);
      if (res.ok) {
        setSyncStatus('synced');
        notify(`Reconnected ${mdHandle.name}.`);
        return;
      }
    }
    const handle = await pickAndLinkMarkdownFile(md);
    if (handle) {
      setMdHandle(handle);
      setSyncStatus('synced');
      void saveMarkdownHandle(handle);
      notify(`Auto-sync linked to ${handle.name}!`);
    }
  };

  const handleClearLog = () => {
    setEvents([]);
    notify('Cleared chronological activity log (live snapshot kept).');
  };

  const arrivalRef = useDialog<HTMLDivElement>({ open: !arrivalDismissed });
  const surfaceMenuRef = useDialog<HTMLDivElement>({
    open: showSurfaceMenu,
    onClose: () => setShowSurfaceMenu(false),
    trapFocus: false,
  });

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-dvh flex flex-col"
        style={{ background: 'var(--surface-chrome)', color: 'var(--surface-chrome-text)' }}
      >
        {/* Top Studio Chrome */}
        <header
          className="sticky top-0 z-30 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b-2"
          style={{
            background: 'var(--surface-chrome)',
            borderColor: 'var(--surface-chrome-border)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0 order-1">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center font-editorial font-bold text-base shrink-0 bg-[#ffd166] text-[#231942] border-2 border-[#231942] shadow-[2px_2px_0_#231942]">
              27
            </div>
            <div className="min-w-0 hidden lg:block">
              <h1 className="font-editorial text-xl font-bold leading-none truncate">
                Make it POSSIBLE!
              </h1>
              <p
                className="font-stamp text-[11px] font-medium tracking-[0.08em] mt-1 whitespace-nowrap"
                style={{ color: 'var(--surface-chrome-muted)' }}
              >
                Issue 2027 · Vision Studio
              </p>
            </div>
          </div>

          {/* Clean 3-Tab Navigation: Vision Board | Weekly | Archive */}
          <nav
            className="flex items-center justify-center gap-1 order-3 w-full sm:order-2 sm:w-auto "
            aria-label="Studio views"
          >
            {([
              { id: 'bingo' as const, label: 'Vision Board', icon: Grid3X3, dot: '#2d63e2' },
              { id: 'wall' as const, label: 'Weekly', icon: Layers, dot: '#f05a3e' },
              { id: 'archive' as const, label: 'Archive', icon: Archive, dot: '#46a87e' },
            ]).map((tab) => {
              const Icon = tab.icon;
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    playSoftTap();
                    setView(tab.id);
                  }}
                  className={`flex-1 sm:flex-none min-h-[40px] px-3 rounded-lg text-[13px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${active ? '' : 'tool-btn'}`}
                  style={{
                    background: active ? 'var(--surface-pill-active)' : 'var(--surface-pill-bg)',
                    color: active ? 'var(--surface-pill-active-text)' : 'var(--surface-chrome-text)',
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: tab.dot }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Studio Tools */}
          <div className="flex items-center gap-1 order-2 sm:order-3">
            {/* Edition switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  playSoftTap();
                  setShowSurfaceMenu((v) => !v);
                }}
                aria-label="Switch board surface"
                aria-expanded={showSurfaceMenu}
                title="Switch board edition"
                className="tool-btn min-w-[40px] min-h-[40px] rounded-lg inline-flex items-center justify-center"
                style={{ background: 'var(--surface-pill-bg)' }}
              >
                <Palette className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {showSurfaceMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowSurfaceMenu(false)} />
                    <motion.div
                      ref={surfaceMenuRef}
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 z-50 sm:w-60 rounded-xl bg-paper text-fg border-2 border-line shadow-hard-5 p-2 space-y-1"
                    >
                      {SURFACE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectSurface(opt.id)}
                          aria-pressed={board.surface === opt.id}
                          className={`w-full min-h-[44px] px-2.5 rounded-lg flex items-center gap-2.5 text-left transition-colors ${
                            board.surface === opt.id ? 'bg-[#ffd166] text-[#231942]' : 'hover:bg-wash'
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-md border-2 border-line shrink-0"
                            style={{ backgroundColor: opt.swatch }}
                          />
                          <div>
                            <div className="text-sm font-bold leading-tight">{opt.label}</div>
                            <div className="text-[11px] opacity-80">{opt.subtitle}</div>
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              aria-label="Undo"
              title="Undo (Ctrl/Cmd+Z)"
              className="tool-btn hidden min-[380px]:inline-flex min-w-[40px] min-h-[40px] rounded-lg items-center justify-center disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              aria-label="Redo"
              title="Redo (Ctrl/Cmd+Shift+Z)"
              className="tool-btn hidden sm:inline-flex min-w-[40px] min-h-[40px] rounded-lg items-center justify-center disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>

            {/* Toggleable String Lights */}
            <button
              type="button"
              onClick={() => {
                const next = !lightsOn;
                setLightsOn(next);
                playLightSwitch(next);
                notify(next ? 'Lights on! ✦' : 'Lights dimmed.');
              }}
              aria-pressed={lightsOn}
              aria-label="Toggle string lights"
              title={lightsOn ? 'Turn lights off' : 'Turn lights on'}
              className="min-w-[40px] min-h-[40px] rounded-lg inline-flex items-center justify-center transition-colors border-2 hover:brightness-105"
              style={{
                background: lightsOn ? '#ffd166' : 'var(--surface-pill-bg)',
                color: lightsOn ? '#231942' : 'var(--surface-chrome-text)',
                borderColor: 'var(--surface-chrome-border)',
              }}
            >
              <Lightbulb className="w-4 h-4" />
            </button>

            {/* Time Capsule Envelope */}
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                setShowCapsule(true);
              }}
              aria-label="Open Time Capsule letter to Dec 2027 self"
              title="Letter to Dec 2027 Self"
              className="tool-btn min-w-[40px] min-h-[40px] px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold"
              style={{ background: 'var(--surface-pill-bg)' }}
            >
              <Mail className="w-4 h-4 text-[#f05a3e]" />
              <span className="hidden xl:inline whitespace-nowrap">
                {board.timeCapsule.sealed && !board.timeCapsule.earlyBroken ? 'Sealed' : '2027 Letter'}
              </span>
            </button>

            {/* Context-Aware Guide Button */}
            <button
              type="button"
              onClick={() => {
                playSoftTap();
                setShowGuide(true);
              }}
              aria-label="Page guide and tips"
              title="How to use this page"
              className="min-w-[40px] min-h-[40px] px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold border-2 border-[#231942] bg-[#d7ecfa] text-[#231942] hover:bg-[#c3e2f7] transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden xl:inline whitespace-nowrap">Guide</span>
            </button>

            <SoundPopover />
          </div>
        </header>

        {/* Main Active View */}
        <main key={view} className="view-enter flex-1 flex flex-col min-h-0">
          {view !== 'archive' && safekeeping.backupDue && (
            <BackupReminder
              onBackUp={() => {
                playSoftTap();
                setView('archive');
              }}
              onDismiss={() => {
                playSoftTap();
                safekeeping.snoozeBackup();
              }}
            />
          )}
          {view === 'bingo' && (
            <BingoView
              bingo={board.bingo}
              words={mindMapWords}
              activeWordFilter={wordFilter}
              onWordFilterChange={setActiveWordFilter}
              mediaUrls={mediaUrls}
              lightsOn={lightsOn}
              isNight={board.surface === 'night'}
              onToggleDarkMode={() =>
                handleSelectSurface(board.surface === 'night' ? lastLightSurfaceRef.current : 'night')
              }
              onChange={handleBingoChange}
              onGoalMarkedDone={(tile) => {
                logEvent('vision-board', `Marked goal DONE: "${tile.label}"`);
                setJournalTile(tile);
              }}
              onEditJournal={(tile) => setJournalTile(tile)}
              onUploadTilePhoto={(id, f) => void handleUploadTilePhoto(id, f)}
              onRemoveTilePhoto={handleRemoveTilePhoto}
              onNotify={notify}
            />
          )}

          {view === 'wall' && (
            <>
              <WeeklyDeskPanel
                habits={board.weeklyHabits}
                words={mindMapWords}
                reflections={board.weeklyReflections}
                isNight={board.surface === 'night'}
                onChangeHabits={(weeklyHabits, coalesceKey) =>
                  editBoard((prev) => ({ ...prev, weeklyHabits }), { undoable: true, coalesceKey })
                }
                onLogHabitEvent={(summary, key) => logEvent('weekly', summary, key)}
                onChangeReflection={(weekKey, nextRef) => {
                  editBoard(
                    (prev) => ({
                      ...prev,
                      weeklyReflections: { ...prev.weeklyReflections, [weekKey]: nextRef },
                    }),
                    { undoable: true, coalesceKey: `reflection:${weekKey}` },
                  );
                  if (nextRef.focus.trim() || nextRef.win.trim()) {
                    logEvent(
                      'weekly',
                      `Updated ${weekKey} reflection (focus: "${nextRef.focus.slice(0, 60)}" / win: "${nextRef.win.slice(0, 60)}")`,
                      `ref:${weekKey}`,
                    );
                  }
                }}
                onOpenGuide={() => setShowGuide(true)}
                onNotify={notify}
              />
              <MindMapCanvas
                mindMap={board.mindMap}
                goalCountsByWord={goalCountsByWord}
                lightsOn={lightsOn}
                isNight={board.surface === 'night'}
                onChange={handleMindMapChange}
                onAddWord={handleAddWord}
                onRemoveWord={handleRemoveWord}
                onAddNote={handleAddNote}
                onJumpToWordGoals={(wordId) => {
                  playSoftTap();
                  setActiveWordFilter(wordId);
                  setView('bingo');
                }}
                onNotify={notify}
              />
            </>
          )}

          {view === 'archive' && (
            <ArchiveView
              board={board}
              events={events}
              snapshots={snapshots}
              linkedFileName={mdHandle?.name ?? null}
              syncStatus={syncStatus}
              onLinkFile={() => void handleLinkMarkdownFile()}
              onClearLog={handleClearLog}
              onSaveSnapshot={handleSaveSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onImportBackup={handleImportBackup}
              onBackupExported={safekeeping.noteBackup}
              isProtected={safekeeping.isProtected}
              lastBackupAt={safekeeping.lastBackupAt}
              onAskToKeep={safekeeping.askToKeep}
              onNotify={notify}
            />
          )}
        </main>

        {/* Completion Journaling Modal */}
        <CompletionJournalModal
          tile={journalTile}
          imageUrl={journalTile?.mediaId ? (mediaUrls[journalTile.mediaId] ?? null) : null}
          words={mindMapWords}
          onSave={handleSaveJournal}
          onClose={() => setJournalTile(null)}
        />

        {/* Context-Aware Page Guide Modal */}
        <PageGuideModal open={showGuide} page={view} onClose={() => setShowGuide(false)} />

        {/* Time Capsule Modal */}
        <TimeCapsuleModal
          open={showCapsule}
          capsule={board.timeCapsule}
          onChange={(nextCapsule) => {
            if (nextCapsule.sealed && !board.timeCapsule.sealed) {
              logEvent('capsule', `Sealed Time Capsule letter (opens ${nextCapsule.unlockDate})`);
            } else if (nextCapsule.earlyBroken && !board.timeCapsule.earlyBroken) {
              logEvent('capsule', 'Tore open Time Capsule letter early');
            }
            editBoard((prev) => ({ ...prev, timeCapsule: nextCapsule }));
          }}
          onClose={() => setShowCapsule(false)}
        />

        {/* Initial Dimmed Arrival Curtain — unlit string lights sit right across the top */}
        <AnimatePresence>
          {!arrivalDismissed && (
            <motion.div
              ref={arrivalRef}
              role="dialog"
              aria-modal="true"
              aria-label="Turn the lights on"
              initial={{ opacity: 1 }}
              // Hold while the bulbs light one after another, then lift the curtain
              exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.55, delay: 0.5, ease: 'easeOut' } }}
              className="arrival fixed inset-0 z-50 flex flex-col items-center justify-center p-6 bg-[#130f22]/[0.88] backdrop-blur-[2px] overflow-hidden"
            >
              <div className="pointer-events-none absolute top-0 inset-x-0">
                <ArrivalLights />
              </div>

              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 1.04, y: -8 }}
                transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                className="relative w-full max-w-sm rounded-2xl bg-[#1e1836] text-[#faf6ed] border-2 border-[#ffd166]/65 shadow-[6px_6px_0_#0b0814] p-7 text-center"
              >
                <span className="inline-block font-stamp text-[11px] font-semibold tracking-[0.06em] px-2.5 py-1 rounded-sm bg-[#ffd166]/15 text-[#ffd166] border border-[#ffd166]/35">
                  Make it POSSIBLE! · 2027
                </span>
                <h2 className="mt-4 font-editorial text-4xl sm:text-5xl font-bold leading-[1.05] tracking-[-0.015em] text-white text-balance">
                  Turn the lights on.
                </h2>
                <p className="mt-3 text-[15px] text-[#c8c0dc] leading-relaxed text-pretty">
                  Flip the switch and step into your 2027 vision board.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLightsOn(true);
                    setArrivalDismissed(true);
                    playLightSwitch(true);
                  }}
                  className="mt-6 min-h-[48px] px-6 rounded-full bg-[#ffd166] hover:bg-[#ffdc85] text-[#231942] border-2 border-[#231942] shadow-[3px_3px_0_#f05a3e] font-bold text-sm inline-flex items-center gap-2 transition-[transform,background-color] active:translate-y-0.5"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>Turn Lights On</span>
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet Floating Toast */}
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] inset-x-0 z-50 px-4 flex justify-center pointer-events-none"
        >
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                className="px-4 py-2 rounded-full bg-[#231942] text-[#ffd166] border-2 border-[#ffd166]/50 shadow-[3px_3px_0_#f05a3e] text-[13px] font-semibold text-center text-balance"
              >
                {toast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
export default App;
