import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, AnimatePresence, motion } from 'motion/react';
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
  type BingoTile,
  type BoardSnapshot,
  type BoardState,
  type MindMapState,
  type SurfaceId,
  SURFACE_OPTIONS,
  createStarterBoard,
  makeId,
} from '../domain/board';
import { appendActivityEvent, generateYearLogMarkdown } from '../domain/yearLog';
import {
  clearActivityLog,
  getMediaBlob,
  loadActivityLog,
  loadBoardState,
  loadSnapshots,
  putMediaBlob,
  saveActivityLog,
  saveBoardState,
  saveSnapshots,
} from '../services/boardStore';
import {
  type LocalMarkdownHandle,
  pickAndLinkMarkdownFile,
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

type ViewTab = 'bingo' | 'wall' | 'archive';

export function App() {
  const [board, setBoard] = useState<BoardState>(() => createStarterBoard());
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [snapshots, setSnapshots] = useState<BoardSnapshot[]>([]);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [view, setView] = useState<ViewTab>('bingo');
  const [activeWordFilter, setActiveWordFilter] = useState<string | null>(null);
  const [journalTile, setJournalTile] = useState<BingoTile | null>(null);
  const [showSurfaceMenu, setShowSurfaceMenu] = useState(false);
  const [showCapsule, setShowCapsule] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [lightsOn, setLightsOn] = useState(false);
  const [arrivalDismissed, setArrivalDismissed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [past, setPast] = useState<BoardState[]>([]);
  const [future, setFuture] = useState<BoardState[]>([]);
  const [mdHandle, setMdHandle] = useState<LocalMarkdownHandle | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'synced' | 'needs-permission'>('idle');

  const saveTimerRef = useRef<number | null>(null);
  const mdSyncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const urlsRef = useRef<Record<string, string>>({});

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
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
    return () => window.removeEventListener('pointerdown', wakeAmbience);
  }, []);

  // Hydrate board, activity log, snapshots & media Blobs from IndexedDB
  useEffect(() => {
    let active = true;
    void (async () => {
      const [loadedBoard, loadedSnaps, loadedEvents] = await Promise.all([
        loadBoardState(),
        loadSnapshots(),
        loadActivityLog(),
      ]);
      if (!active) return;
      setBoard(loadedBoard);
      setSnapshots(loadedSnaps);
      setEvents(loadedEvents);
      document.documentElement.setAttribute('data-surface', loadedBoard.surface);

      const urlMap: Record<string, string> = {};
      for (const tile of loadedBoard.bingo.tiles) {
        if (tile.mediaId && !urlMap[tile.mediaId]) {
          const blob = await getMediaBlob(tile.mediaId);
          if (blob && active) urlMap[tile.mediaId] = URL.createObjectURL(blob);
        }
      }
      if (active) {
        urlsRef.current = urlMap;
        setMediaUrls(urlMap);
        setHydrated(true);
      }
    })();
    return () => {
      active = false;
      Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-surface', board.surface);
  }, [board.surface]);

  // Debounced IndexedDB persistence for board
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveBoardState(board);
    }, 300);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [board, hydrated]);

  // Debounced IndexedDB persistence for activity log
  useEffect(() => {
    if (!hydrated) return;
    void saveActivityLog(events);
  }, [events, hydrated]);

  // Optional Chrome/Edge local .md auto-sync
  useEffect(() => {
    if (!hydrated || !mdHandle) return;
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
  }, [board, events, mdHandle, hydrated]);

  const commitBoard = useCallback((next: BoardState, recordUndo = false) => {
    setBoard((prev) => {
      if (recordUndo) {
        setPast((p) => [...p.slice(-24), prev]);
        setFuture([]);
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      if (!previous) return prevPast;
      playUndoRustle();
      setFuture((f) => [board, ...f.slice(0, 24)]);
      setBoard(previous);
      return prevPast.slice(0, -1);
    });
  }, [board]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      if (!next) return prevFuture;
      playUndoRustle();
      setPast((p) => [...p.slice(-24), board]);
      setBoard(next);
      return prevFuture.slice(1);
    });
  }, [board]);

  // Global Undo/Redo keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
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

  const storePhotoFile = useCallback(
    async (file: File): Promise<string | null> => {
      const res = await processUploadedPhoto(file);
      if (!res.ok) {
        notify(res.error);
        return null;
      }
      const mediaId = makeId('img');
      await putMediaBlob(mediaId, res.blob);
      const url = URL.createObjectURL(res.blob);
      urlsRef.current = { ...urlsRef.current, [mediaId]: url };
      setMediaUrls((prev) => ({ ...prev, [mediaId]: url }));
      return mediaId;
    },
    [notify],
  );

  const handleUploadTilePhoto = useCallback(
    async (tileId: string, file: File) => {
      const mediaId = await storePhotoFile(file);
      if (!mediaId) return;
      const tile = board.bingo.tiles.find((t) => t.id === tileId);
      playPinPopIn();
      commitBoard(
        {
          ...board,
          bingo: {
            ...board.bingo,
            tiles: board.bingo.tiles.map((t) => (t.id === tileId ? { ...t, mediaId } : t)),
          },
        },
        true,
      );
      logEvent('photo', `Added photo to goal "${tile?.label ?? tileId}"`);
      notify('Photo added to goal tile! ✦');
    },
    [board, commitBoard, logEvent, notify, storePhotoFile],
  );

  const handleRemoveTilePhoto = useCallback(
    (tileId: string) => {
      const tile = board.bingo.tiles.find((t) => t.id === tileId);
      commitBoard(
        {
          ...board,
          bingo: {
            ...board.bingo,
            tiles: board.bingo.tiles.map((t) => (t.id === tileId ? { ...t, mediaId: null } : t)),
          },
        },
        true,
      );
      logEvent('photo', `Removed photo from goal "${tile?.label ?? tileId}"`);
      notify('Photo cleared from tile.');
    },
    [board, commitBoard, logEvent, notify],
  );

  const handleSaveJournal = (tileId: string, prompt: string, entry: string) => {
    const completedAt = new Date().toISOString();
    const tile = board.bingo.tiles.find((t) => t.id === tileId);
    commitBoard(
      {
        ...board,
        bingo: {
          ...board.bingo,
          tiles: board.bingo.tiles.map((t) =>
            t.id === tileId ? { ...t, completionJournal: { prompt, entry, completedAt } } : t,
          ),
        },
      },
      true,
    );
    logEvent(
      'journal',
      entry
        ? `Reflected on completing "${tile?.label ?? 'goal'}": "${entry.slice(0, 120)}"`
        : `Completed "${tile?.label ?? 'goal'}" (skipped reflection)`,
    );
    notify('Reflection saved to YEAR_LOG_2027.md! ✦');
  };

  const handleMindMapChange = (nextMap: MindMapState, recordUndo = false) => {
    commitBoard({ ...board, mindMap: nextMap }, recordUndo);
  };

  const handleAddWord = (label: string, color: string) => {
    playPinPopIn();
    const nextMap = createCategoryNode(board.mindMap, label, color);
    commitBoard({ ...board, mindMap: nextMap }, true);
    logEvent('mind-map', `Added mind-map word "${label}"`);
    notify(`Added "${label}" to Mind Map.`);
  };

  const handleRemoveWord = (wordId: string, label: string) => {
    playPinPullOut();
    const removedIds = new Set([wordId]);
    for (const n of board.mindMap.nodes) {
      if (n.parentId === wordId) removedIds.add(n.id);
    }
    const nextMap: MindMapState = {
      nodes: board.mindMap.nodes.filter((n) => !removedIds.has(n.id)),
      edges: board.mindMap.edges.filter(
        (e) => !removedIds.has(e.fromId) && !removedIds.has(e.toId),
      ),
    };
    const nextTiles = board.bingo.tiles.map((t) => ({
      ...t,
      wordIds: t.wordIds.filter((id) => id !== wordId),
    }));
    const nextHabits = board.weeklyHabits.map((h) =>
      h.wordId === wordId ? { ...h, wordId: null } : h,
    );
    commitBoard(
      { ...board, mindMap: nextMap, bingo: { ...board.bingo, tiles: nextTiles }, weeklyHabits: nextHabits },
      true,
    );
    if (activeWordFilter === wordId) setActiveWordFilter(null);
    logEvent('mind-map', `Removed word "${label}" (and its attached notes)`);
    notify(`Removed "${label}". Press Ctrl/Cmd+Z to undo.`);
  };

  const handleAddNote = (parentId: string, parentLabel: string) => {
    playPaperSettle();
    const nextMap = createNoteNode(board.mindMap, parentId);
    commitBoard({ ...board, mindMap: nextMap }, true);
    logEvent('mind-map', `Added a reminder note connected to "${parentLabel}"`);
  };

  const handleSelectSurface = (surface: SurfaceId) => {
    playSurfaceSwitch();
    commitBoard({ ...board, surface }, false);
    logEvent('system', `Switched board edition to ${surface}`, 'surface');
    setShowSurfaceMenu(false);
  };

  const handleSaveSnapshot = (snap: BoardSnapshot) => {
    const next = [snap, ...snapshots];
    setSnapshots(next);
    void saveSnapshots(next);
    logEvent('system', `Saved snapshot "${snap.label}" (${snap.season})`);
  };

  const handleRestoreSnapshot = (snap: BoardSnapshot) => {
    playPaperSettle();
    commitBoard(JSON.parse(JSON.stringify(snap.board)) as BoardState, true);
    logEvent('system', `Restored snapshot "${snap.label}"`);
    setView('bingo');
  };

  const handleImportBackup = async (
    importedBoard: BoardState,
    importedSnaps: BoardSnapshot[],
    importedEvents: ActivityEvent[],
  ) => {
    commitBoard(importedBoard, true);
    setSnapshots(importedSnaps);
    setEvents(importedEvents);
    await Promise.all([saveSnapshots(importedSnaps), saveActivityLog(importedEvents)]);
    Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    const urlMap: Record<string, string> = {};
    for (const tile of importedBoard.bingo.tiles) {
      if (tile.mediaId) {
        const blob = await getMediaBlob(tile.mediaId);
        if (blob) urlMap[tile.mediaId] = URL.createObjectURL(blob);
      }
    }
    urlsRef.current = urlMap;
    setMediaUrls(urlMap);
  };

  const handleLinkMarkdownFile = async () => {
    const md = generateYearLogMarkdown(board, events);
    const handle = await pickAndLinkMarkdownFile(md);
    if (handle) {
      setMdHandle(handle);
      setSyncStatus('synced');
      notify(`Auto-sync linked to ${handle.name}!`);
    }
  };

  const handleClearLog = () => {
    setEvents([]);
    void clearActivityLog();
    notify('Cleared chronological activity log (live snapshot kept).');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="min-h-dvh flex flex-col"
        style={{ background: 'var(--surface-chrome)', color: 'var(--surface-chrome-text)' }}
      >
        {/* Top Studio Chrome */}
        <header
          className="sticky top-0 z-30 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b"
          style={{
            background: 'var(--surface-chrome)',
            borderColor: 'var(--surface-chrome-border)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0 order-1">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center font-editorial font-bold text-base shrink-0 bg-[#ffd166] text-[#231942] border-2 border-[#231942] shadow-[2px_2px_0_#231942]">
              27
            </div>
            <div className="min-w-0 hidden sm:block">
              <h1 className="font-editorial text-xl font-bold leading-none truncate">
                Make it POSSIBLE!
              </h1>
              <p
                className="font-stamp text-[10px] font-semibold tracking-[0.18em] uppercase mt-0.5"
                style={{ color: 'var(--surface-chrome-muted)' }}
              >
                Issue 2027 · Vision Studio
              </p>
            </div>
          </div>

          {/* Clean 3-Tab Navigation: Vision Board | Weekly | Archive */}
          <nav
            className="flex items-center justify-center gap-1 order-3 w-full sm:order-2 sm:w-auto pt-1 sm:pt-0 border-t border-white/10 sm:border-t-0"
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
                  onClick={() => {
                    playSoftTap();
                    setView(tab.id);
                  }}
                  className="flex-1 sm:flex-none min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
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
                title="Switch board edition"
                className="min-w-[40px] min-h-[40px] rounded-lg inline-flex items-center justify-center transition-colors"
                style={{ background: 'var(--surface-pill-bg)' }}
              >
                <Palette className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {showSurfaceMenu && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowSurfaceMenu(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      className="absolute right-0 mt-2 z-50 w-60 rounded-xl bg-white text-[#231942] border-2 border-[#231942] shadow-[5px_5px_0_#231942] p-2"
                    >
                      {SURFACE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectSurface(opt.id)}
                          className={`w-full min-h-[44px] px-2.5 rounded-lg flex items-center gap-2.5 text-left transition-colors ${
                            board.surface === opt.id ? 'bg-[#ffd166]' : 'hover:bg-[#f8f6f0]'
                          }`}
                        >
                          <span
                            className="w-7 h-7 rounded-md border-2 border-[#231942] shrink-0"
                            style={{ backgroundColor: opt.swatch }}
                          />
                          <div>
                            <div className="text-sm font-bold leading-tight">{opt.label}</div>
                            <div className="text-[11px] text-[#5a5075]">{opt.subtitle}</div>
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
              disabled={past.length === 0}
              aria-label="Undo"
              title="Undo (Ctrl/Cmd+Z)"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] rounded-lg items-center justify-center disabled:opacity-35 hover:bg-black/10"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              aria-label="Redo"
              title="Redo (Ctrl/Cmd+Shift+Z)"
              className="hidden sm:inline-flex min-w-[40px] min-h-[40px] rounded-lg items-center justify-center disabled:opacity-35 hover:bg-black/10"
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
              className="min-w-[40px] min-h-[40px] rounded-lg inline-flex items-center justify-center transition-colors border-2 border-[#231942]"
              style={{
                background: lightsOn ? '#ffd166' : 'var(--surface-pill-bg)',
                color: lightsOn ? '#231942' : 'var(--surface-chrome-text)',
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
              className="min-w-[40px] min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold transition-colors"
              style={{ background: 'var(--surface-pill-bg)' }}
            >
              <Mail className="w-4 h-4 text-[#f05a3e]" />
              <span className="hidden lg:inline">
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
              className="min-w-[40px] min-h-[40px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-bold border-2 border-[#231942] bg-[#d7ecfa] text-[#231942] hover:bg-[#c3e2f7] transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden lg:inline">Guide</span>
            </button>

            <SoundPopover />
          </div>
        </header>

        {/* Main Active View */}
        <main className="flex-1 flex flex-col min-h-0">
          {view === 'bingo' && (
            <BingoView
              bingo={board.bingo}
              words={mindMapWords}
              activeWordFilter={activeWordFilter}
              onWordFilterChange={setActiveWordFilter}
              mediaUrls={mediaUrls}
              lightsOn={lightsOn}
              isNight={board.surface === 'night'}
              onToggleDarkMode={() =>
                handleSelectSurface(board.surface === 'night' ? 'newsprint' : 'night')
              }
              onChange={(nextBingo) => {
                if (nextBingo.size !== board.bingo.size) {
                  logEvent('vision-board', `Resized Vision Board to ${nextBingo.size}×${nextBingo.size}`);
                }
                commitBoard({ ...board, bingo: nextBingo }, true);
              }}
              onGoalMarkedDone={(tile) => {
                logEvent('vision-board', `Marked goal DONE: "${tile.label}"`);
                setJournalTile(tile);
              }}
              onEditJournal={(tile) => setJournalTile(tile)}
              onUploadTilePhoto={(id, f) => void handleUploadTilePhoto(id, f)}
              onRemoveTilePhoto={handleRemoveTilePhoto}
            />
          )}

          {view === 'wall' && (
            <>
              <WeeklyDeskPanel
                habits={board.weeklyHabits}
                words={mindMapWords}
                reflections={board.weeklyReflections}
                isNight={board.surface === 'night'}
                onChangeHabits={(nextHabits) =>
                  commitBoard({ ...board, weeklyHabits: nextHabits }, false)
                }
                onLogHabitEvent={(summary, key) => logEvent('weekly', summary, key)}
                onChangeReflection={(weekKey, nextRef) => {
                  commitBoard(
                    {
                      ...board,
                      weeklyReflections: { ...board.weeklyReflections, [weekKey]: nextRef },
                    },
                    false,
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
              onImportBackup={(b, s, ev) => void handleImportBackup(b, s, ev)}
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
            commitBoard({ ...board, timeCapsule: nextCapsule }, false);
          }}
          onClose={() => setShowCapsule(false)}
        />

        {/* Initial Dimmed Arrival Curtain — unlit string lights sit right across the top */}
        <AnimatePresence>
          {!arrivalDismissed && (
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Turn the lights on"
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 bg-[#130f22]/[0.88] backdrop-blur-[2px] overflow-hidden"
            >
              <div className="pointer-events-none absolute top-0 inset-x-0 flex justify-center overflow-hidden">
                <StringLights on={lightsOn} isNight={true} />
              </div>

              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 1.04, y: -8 }}
                transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                className="relative w-full max-w-sm rounded-2xl bg-[#1e1836] text-[#faf6ed] border-2 border-[#ffd166]/65 shadow-[6px_6px_0_#0b0814] p-7 text-center"
              >
                <span className="inline-block font-stamp text-[10px] font-bold uppercase tracking-[0.24em] px-2.5 py-1 rounded-sm bg-[#ffd166]/15 text-[#ffd166] border border-[#ffd166]/35">
                  Make it POSSIBLE! · 2027
                </span>
                <h2 className="mt-4 font-editorial text-3xl sm:text-4xl font-bold leading-tight text-white">
                  Turn the lights on.
                </h2>
                <p className="mt-2 text-sm text-[#c8c0dc] leading-relaxed">
                  Click the switch to light up the string lights and step into your 2027 vision board.
                </p>
                <button
                  type="button"
                  autoFocus
                  onClick={() => {
                    setLightsOn(true);
                    setArrivalDismissed(true);
                    playLightSwitch(true);
                  }}
                  className="mt-6 min-h-[48px] px-6 rounded-full bg-[#ffd166] hover:bg-[#ffdc85] text-[#231942] border-2 border-[#231942] shadow-[3px_3px_0_#f05a3e] font-bold text-sm inline-flex items-center gap-2 transition-transform active:translate-y-0.5"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>Turn Lights On</span>
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quiet Floating Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#231942] text-[#ffd166] border-2 border-[#231942] shadow-[3px_3px_0_#f05a3e] text-xs font-bold whitespace-nowrap"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
export default App;
