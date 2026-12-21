import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Volume2, VolumeX } from "lucide-react";
import { CONTENT } from "@/lib/wrapped-content";
import { SLIDES } from "./slides";
import { useMusic } from "./use-music";

const slideMotion = {
  enter: (dir: number) => ({ x: dir > 0 ? "35%" : "-35%", opacity: 0, scale: 0.96 }),
  center: { x: 0, opacity: 1, scale: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? "-35%" : "35%", opacity: 0, scale: 0.96 }),
};

export function Wrapped() {
  const [[index, dir], setPosition] = useState<[number, number]>([0, 1]);
  const [audioModalOpen, setAudioModalOpen] = useState(true);

  const stageRef = useRef<HTMLDivElement>(null);

const enterFullscreen = useCallback(() => {
  if (typeof document === "undefined") return;
  if (document.fullscreenElement) return;

  const target = document.documentElement; // or stageRef.current
  void target.requestFullscreen?.().catch(() => {
    // Ignore if blocked by sandboxed iframe or browser policy
  });
}, []);

  const { playing, setOn, track } = useMusic(
    CONTENT.musicUrl,
    CONTENT.musicStartSec,
  );
  const last = SLIDES.length - 1;
  const isIntroSlide = index === 0;
  const isBlockedByAudioModal = audioModalOpen && isIntroSlide;

  // Track one-time auto-start and explicit user mutes so gestures don't fight manual toggles.
  const hasAutoStarted = useRef(false);
  const userMuted = useRef(false);

  const setMusic = useCallback(
    (on: boolean) => {
      userMuted.current = !on;
      hasAutoStarted.current = true;
      setOn(on);
    },
    [setOn],
  );

  const ensureMusicStarted = useCallback(() => {
    if (hasAutoStarted.current || userMuted.current) return;
    hasAutoStarted.current = true;
    setOn(true);
  }, [setOn]);

  // Slides start their entrance animations in the browser, once the page is ready.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  // Always show the reminder modal when returning to Slide 1.
  useEffect(() => {
    if (index === 0) {
      setAudioModalOpen(true);
    }
  }, [index]);

  const go = useCallback(
    (step: number) => {
      if (isBlockedByAudioModal) return;
      setPosition(([i]) => [Math.min(last, Math.max(0, i + step)), step]);
    },
    [isBlockedByAudioModal, last],
  );

  const goNext = useCallback(() => {
    if (isBlockedByAudioModal) return;
    ensureMusicStarted();
    go(1);
  }, [ensureMusicStarted, go, isBlockedByAudioModal]);

  const replay = useCallback(() => {
    hasAutoStarted.current = false;
    userMuted.current = false;
    setAudioModalOpen(true);
    setPosition([0, -1]);
  }, []);

    const handleAudioModalDismiss = useCallback(
    (enableMusic = true) => {
      setAudioModalOpen(false);
      setMusic(enableMusic);
    },
    [setMusic],
  );

  // Ensure music starts if index lands on Slide 2+ directly (and modal isn't blocking).
  useEffect(() => {
    if (index >= 1 && !isBlockedByAudioModal) {
      ensureMusicStarted();
    }
  }, [index, isBlockedByAudioModal, ensureMusicStarted]);

  // First user gesture (tap, click, or key press) unlocks and starts music once,
  // ignoring interactions while the audio modal is blocking Slide 1.
  useEffect(() => {
    const isInsideAudioModal = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("[data-audio-modal]"));

    const onFirstGesture = (e: Event) => {
      if (isBlockedByAudioModal || isInsideAudioModal(e.target)) return;
      ensureMusicStarted();
    };

    const options = { capture: true } as const;
    window.addEventListener("pointerdown", onFirstGesture, options);
    window.addEventListener("keydown", onFirstGesture, options);

    return () => {
      window.removeEventListener("pointerdown", onFirstGesture, options);
      window.removeEventListener("keydown", onFirstGesture, options);
    };
  }, [ensureMusicStarted, isBlockedByAudioModal]);

  // keyboard: ← →
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isBlockedByAudioModal) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, isBlockedByAudioModal]);

  // swipe + tap left/right
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const onPointerDown = (e: PointerEvent) => {
    const insideModal =
      e.target instanceof Element && Boolean(e.target.closest("[data-audio-modal]"));
    if (!insideModal && !isBlockedByAudioModal) {
      ensureMusicStarted();
    }
    touchStart.current = { x: e.clientX, y: e.clientY };
    swiped.current = false;
  };
  const onPointerUp = (e: PointerEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || isBlockedByAudioModal) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      const step = dx < 0 ? 1 : -1;
      go(step);
    }
  };
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (isBlockedByAudioModal) return;
    if ((e.target as HTMLElement).closest("button, a, [data-audio-modal]")) return;
    const box = e.currentTarget.getBoundingClientRect();
    const step = e.clientX - box.left < box.width * 0.35 ? -1 : 1;
    go(step);
  };

  const slide = SLIDES[index] ?? SLIDES[0];
  if (!slide) return null;
  const Slide = slide.Component;

  return (
    <MotionConfig reducedMotion="user">
      <main className="fixed inset-0 grid h-dvh place-items-center overflow-hidden bg-ink font-sans">
        <div
          data-testid="wrapped-stage"
          data-slide={slide.id}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onClick={onClick}
          className={`${slide.theme} relative h-full w-full touch-pan-y select-none overflow-hidden bg-slide-bg text-slide-fg transition-colors duration-500 sm:h-[min(100dvh-2rem,56rem)] sm:max-w-[26rem] sm:rounded-[2.25rem]`}
        >
          {/* slide */}
          <AnimatePresence mode="wait" custom={dir}>
            {ready && (
              <motion.section
                key={`${slide.id}-${index}`}
                custom={dir}
                variants={slideMotion}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 pb-16 pt-[4.75rem]"
                aria-label={`Slide ${index + 1} of ${SLIDES.length}`}
              >
                <Slide
                  next={() => go(1)}
                  replay={replay}
                  onEnterFullscreen={enterFullscreen}
                  musicOn={playing}
                  setMusic={setMusic}
                  musicTrack={track}
                  audioModalOpen={audioModalOpen}
                  onAudioModalDismiss={(enableMusic = true) => handleAudioModalDismiss(enableMusic)}
                />
              </motion.section>
            )}
          </AnimatePresence>

          {/* stories-style progress bars */}
          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-3">
            <div className="flex gap-1">
              {SLIDES.map((s, i) => (
                <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-slide-fg/30">
                  {i < index && <div className="h-full bg-slide-fg" />}
                  {i === index && (
                    <motion.div
                      className="h-full origin-left bg-slide-fg"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="mt-2.5 flex items-center justify-between">
              <span className="font-display text-sm font-extrabold tracking-tight">
                {CONTENT.name}&apos;s Wrapped <span className="text-slide-accent">♥</span>
              </span>
              {/* music toggle (hidden on Slide 1) */}
              {!isIntroSlide && (
                <button
                  type="button"
                  onClick={() => setMusic(!playing)}
                  aria-label={playing ? "Mute music" : "Unmute music"}
                  aria-pressed={playing}
                  className="pointer-events-auto grid size-10 place-items-center rounded-full bg-slide-fg/15 backdrop-blur-sm transition-transform hover:scale-110 active:scale-95"
                >
                  {playing ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
                </button>
              )}
            </div>
          </header>

          {/* previous / next */}
          <nav className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={index === 0 || isBlockedByAudioModal}
              aria-label="Previous slide"
              className="pointer-events-auto grid size-10 place-items-center rounded-full bg-slide-fg/15 transition-opacity disabled:opacity-0"
            >
              <ChevronLeft className="size-5" />
            </button>
            <span className="text-xs font-bold tabular-nums text-slide-fg/60">
              {index + 1} / {SLIDES.length}
            </span>
            <button
              type="button"
              onClick={goNext}
              disabled={index === last || isBlockedByAudioModal}
              aria-label="Next slide"
              className="pointer-events-auto grid size-10 place-items-center rounded-full bg-slide-fg/15 transition-opacity disabled:opacity-0"
            >
              <ChevronRight className="size-5" />
            </button>
          </nav>
        </div>
      </main>
    </MotionConfig>
  );
}