// Says plainly whether this browser will keep the board, and what to do when it might not.

import { HardDrive, ShieldAlert, ShieldCheck } from 'lucide-react';
import { type KeepAdvice, keepAdvice } from '../../domain/safekeeping';
import { playSoftTap } from '../../audio/foley';

interface KeepSafePanelProps {
  isProtected: boolean;
  lastBackup: string | null;
  storage: { usedMB: number; quotaMB: number } | null;
  onAskToKeep: () => Promise<boolean>;
  onNotify: (msg: string) => void;
}

const ADVICE: Record<KeepAdvice, string> = {
  'home-screen':
    'This browser may clear your board if you do not visit for a week. To keep it, tap Share, then Add to Home Screen. That copy starts empty, so export a backup here first and import it there.',
  dock: 'Safari may clear your board if you do not visit for a week. To keep it, choose File, then Add to Dock. If that copy starts empty, export a backup here and import it there.',
  'ask-browser': 'This browser may clear your board if the device runs low on space.',
};

function currentAdvice(): KeepAdvice {
  const isInstalled = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  return keepAdvice(navigator.userAgent, navigator.maxTouchPoints ?? 0, isInstalled);
}

export function KeepSafePanel({
  isProtected,
  lastBackup,
  storage,
  onAskToKeep,
  onNotify,
}: KeepSafePanelProps) {
  const advice = currentAdvice();
  const Icon = isProtected ? ShieldCheck : ShieldAlert;

  const handleAsk = async () => {
    playSoftTap();
    onNotify(
      (await onAskToKeep())
        ? 'This browser will keep your board.'
        : 'The browser said not yet. It often agrees after a few more visits.',
    );
  };

  return (
    <div className="mt-4 pt-3 border-t border-line-soft space-y-2 text-xs text-fg-muted leading-relaxed">
      <div className="flex items-start gap-2">
        <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-bold text-fg">
            {isProtected ? 'Kept on this device' : 'Saved on this device, but not protected yet'}
          </p>
          <p>
            {isProtected
              ? 'This browser will not clear your board on its own.'
              : ADVICE[advice]}{' '}
            Clearing browser data still erases it, so keep a backup file too.
          </p>
          {!isProtected && advice === 'ask-browser' && (
            <button
              type="button"
              onClick={() => void handleAsk()}
              className="mt-2 min-h-[40px] px-3 rounded-lg bg-well hover:bg-wash text-fg border-2 border-line text-xs font-bold"
            >
              Protect my board
            </button>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 font-stamp font-semibold">
        <HardDrive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          Last backup: {lastBackup ?? 'none yet'}
          {storage && ` · Using ${storage.usedMB} MB of ${storage.quotaMB} MB`}
        </span>
      </div>
    </div>
  );
}
