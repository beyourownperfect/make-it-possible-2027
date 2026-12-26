interface BackupReminderProps {
  onBackUp: () => void;
  onDismiss: () => void;
}

export function BackupReminder({ onBackUp, onDismiss }: BackupReminderProps) {
  return (
    <aside
      aria-label="Backup reminder"
      className="mx-auto mt-4 w-[calc(100%-1.5rem)] max-w-3xl rounded-xl bg-paper text-fg border-2 border-line shadow-hard-3 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3"
    >
      <p className="flex-1 text-sm leading-relaxed">
        <strong>Time for a backup?</strong> Your board is saved only in this browser. A backup file keeps a second copy.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onBackUp}
          className="min-h-[44px] px-4 rounded-lg bg-[#2d63e2] hover:bg-[#214ec0] text-white border-2 border-[#231942] text-sm font-bold"
        >
          Go to backup
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-[44px] px-4 rounded-lg bg-well hover:bg-wash text-fg border-2 border-line text-sm font-bold"
        >
          Not now
        </button>
      </div>
    </aside>
  );
}
