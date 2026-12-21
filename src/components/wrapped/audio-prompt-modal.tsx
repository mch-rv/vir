import { AnimatePresence, motion } from "framer-motion";
import { Volume2 } from "lucide-react";
import { useRef } from "react";

interface AudioReminderModalProps {
  open: boolean;
  onDismiss: () => void;
  onEnterFullscreen?: (() => void | Promise<void>) | undefined;
}

export function AudioReminderModal({
  open,
  onDismiss,
  onEnterFullscreen,
}: AudioReminderModalProps) {
  const dismissingRef = useRef(false);

  const handleGotIt = () => {
    if (dismissingRef.current) return;
    dismissingRef.current = true;

    // Unlock/start audio in the parent via onDismiss first, then request fullscreen.
    onDismiss();
    void Promise.resolve(onEnterFullscreen?.()).catch(() => {});
  };

  return (
    <AnimatePresence
      onExitComplete={() => {
        dismissingRef.current = false;
      }}
    >
      {open && (
        <motion.div
          data-audio-modal
          role="dialog"
          aria-modal="true"
          aria-labelledby="audio-reminder-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-5 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-[300px] rounded-3xl border border-white/15 bg-ink p-6 text-center text-cream shadow-2xl"
          >
            <div className="mx-auto flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-full bg-soft-pink/20 text-soft-pink">
              <Volume2 className="size-6" />
            </div>

            <h2
              id="audio-reminder-title"
              className="mt-4 font-display text-lg font-extrabold tracking-tight"
            >
              Turn up your volume
            </h2>

            <p className="mt-2 text-xs leading-relaxed text-cream/75">
              This Wrapped includes music. Turn on your sound before continuing
              to the next slide.
            </p>

            <button
              type="button"
              onClick={handleGotIt}
              className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-full bg-soft-pink px-4 text-xs font-extrabold text-ink transition-transform hover:scale-[1.02] active:scale-95"
            >
              Got it
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}