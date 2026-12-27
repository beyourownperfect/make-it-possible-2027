// Shared tactile confirm dialog & gentle toast helpers

import { motion, AnimatePresence } from 'motion/react';
import { useDialog } from './useDialog';
import { playSoftTap } from '../audio/foley';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Keep it',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useDialog<HTMLDivElement>({ open, onClose: onCancel });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => {
            playSoftTap();
            onCancel();
          }}
        >
          <motion.div
            ref={dialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-description"
            className="w-full max-w-sm rounded-2xl bg-paper text-fg border-2 border-line shadow-hard-6 p-5"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-title" className="font-editorial text-xl font-bold text-fg">
              {title}
            </h2>
            <p id="confirm-description" className="mt-2 text-sm leading-relaxed text-fg-muted">{description}</p>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                className="min-h-[44px] px-3 sm:px-4 whitespace-nowrap rounded-lg text-sm font-bold text-fg bg-well border-2 border-line hover:bg-wash transition-colors"
                onClick={() => {
                  playSoftTap();
                  onCancel();
                }}
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                className={`min-h-[44px] px-3 sm:px-4 whitespace-nowrap rounded-lg text-sm font-bold text-white border-2 border-line shadow-hard-2 transition-colors ${
                  destructive
                    ? 'bg-coral-deep hover:bg-coral-deeper'
                    : 'bg-[#2d63e2] hover:bg-[#214ec0]'
                }`}
                onClick={onConfirm}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
