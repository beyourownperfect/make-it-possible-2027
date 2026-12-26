import { useCallback, useEffect, useRef, useState } from 'react';
import { EMPTY_SAFEKEEPING, type Safekeeping, isBackupDue } from '../domain/safekeeping';
import {
  isStoragePersisted,
  loadSafekeeping,
  requestPersistentStorage,
  saveSafekeeping,
} from '../services/boardStore';

interface SafekeepingState {
  /** The browser has promised not to clear the board on its own. */
  isProtected: boolean;
  lastBackupAt: string | null;
  backupDue: boolean;
  noteEdit: () => void;
  noteBackup: () => void;
  snoozeBackup: () => void;
  askToKeep: () => Promise<boolean>;
}

/** Asks the browser to keep the board, and tracks when a backup file is worth suggesting. */
export function useSafekeeping(loaded: boolean, boardUpdatedAt: string): SafekeepingState {
  const [record, setRecord] = useState<Safekeeping>(EMPTY_SAFEKEEPING);
  const [isProtected, setIsProtected] = useState(false);
  const [backupDue, setBackupDue] = useState(false);
  const recordRef = useRef(record);
  const readyRef = useRef(false);
  const askedRef = useRef(false);
  const updatedAtRef = useRef(boardUpdatedAt);
  useEffect(() => {
    updatedAtRef.current = boardUpdatedAt;
  });

  const update = useCallback((patch: Partial<Safekeeping>) => {
    recordRef.current = { ...recordRef.current, ...patch };
    setRecord(recordRef.current);
    // Until the saved record is read, writing would replace it with a partial one
    if (readyRef.current) void saveSafekeeping(recordRef.current);
  }, []);

  // Once per visit, so that the suggestion never pops up in the middle of an edit
  useEffect(() => {
    if (!loaded) return;
    let active = true;
    void Promise.all([loadSafekeeping(), isStoragePersisted()]).then(([saved, persisted]) => {
      if (!active) return;
      const early = recordRef.current;
      // An edit or backup made while this was loading wins
      recordRef.current = {
        firstEditAt: saved.firstEditAt ?? recordRef.current.firstEditAt,
        lastBackupAt: recordRef.current.lastBackupAt ?? saved.lastBackupAt,
        snoozedAt: recordRef.current.snoozedAt ?? saved.snoozedAt,
      };
      readyRef.current = true;
      if (early !== EMPTY_SAFEKEEPING) void saveSafekeeping(recordRef.current);
      setRecord(recordRef.current);
      setIsProtected((prev) => prev || persisted);
      setBackupDue(isBackupDue(recordRef.current, updatedAtRef.current, persisted, Date.now()));
    });
    return () => {
      active = false;
    };
  }, [loaded]);

  const askToKeep = useCallback(async () => {
    const kept = await requestPersistentStorage();
    setIsProtected(kept);
    return kept;
  }, []);

  const noteEdit = useCallback(() => {
    if (!recordRef.current.firstEditAt) update({ firstEditAt: new Date().toISOString() });
    if (askedRef.current) return;
    askedRef.current = true;
    void askToKeep();
  }, [askToKeep, update]);

  const noteBackup = useCallback(() => {
    update({ lastBackupAt: new Date().toISOString() });
    setBackupDue(false);
  }, [update]);

  const snoozeBackup = useCallback(() => {
    update({ snoozedAt: new Date().toISOString() });
    setBackupDue(false);
  }, [update]);

  return {
    isProtected,
    lastBackupAt: record.lastBackupAt,
    backupDue,
    noteEdit,
    noteBackup,
    snoozeBackup,
    askToKeep,
  };
}
