// Shared tactile confirm dialog & gentle toast helpers

import { motion, AnimatePresence } from 'motion/react';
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
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="w-full max-w-sm rounded-2xl bg-white text-[#231942] border-2 border-[#231942] shadow-[6px_6px_0_#231942] p-5"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="confirm-title" className="font-editorial text-xl font-bold text-[#231942]">
              {title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5a5075]">{description}</p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                className="min-h-[44px] px-4 rounded-lg text-sm font-bold text-[#231942] bg-[#f4f1ea] border-2 border-[#231942] hover:bg-[#ffd166] transition-colors"
                onClick={() => {
                  playSoftTap();
                  onCancel();
                }}
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                className={`min-h-[44px] px-4 rounded-lg text-sm font-bold text-white border-2 border-[#231942] shadow-[2px_2px_0_#231942] transition-colors ${
                  destructive
                    ? 'bg-[#f05a3e] hover:bg-[#d9482d]'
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
