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
import { isMediaUrl, isVideoUrl, preloadMediaBatchAsync } from "./media-cache";
import { SLIDES } from "./slides";
import { useMusic } from "./use-music";

export const INTRO_LOCK_MS = 10_000;
export const CTA_STAGGER_MS = 200;

const slideMotion = {
  enter: (dir: number) => ({ x: dir > 0 ? "35%" : "-35%", opacity: 0, scale: 0.96 }),
  center: { x: 0, opacity: 1, scale: 1 },
  exit: (dir: number) => ({ x: dir > 0 ? "-35%" : "35%", opacity: 0, scale: 0.96 }),
};

function collectMediaUrls(root: unknown): { priority: string[]; rest: string[] } {
  const priorityImages: string[] = [];
  const priorityVideos: string[] = [];
  const rest: string[] = [];
  const seen = new Set<string>();

  const pushUrl = (url: string, isPriority: boolean, isPosterKey: boolean) => {
    if (!isMediaUrl(url) || seen.has(url)) return;
    seen.add(url);

    if (isPriority) {
      if (isPosterKey || !isVideoUrl(url)) {
        priorityImages.push(url);
      } else {
        priorityVideos.push(url);
      }
      return;
    }

    rest.push(url);
  };

  const walk = (node: unknown, isPriority: boolean, keyName = "", depth = 0) => {
    if (!node || depth > 8) return;

    if (typeof node === "string") {
      pushUrl(node, isPriority, keyName === "poster");
      return;
    }

    if (Array.isArray(node)) {
      for (const item of node) walk(item, isPriority, keyName, depth + 1);
      return;
    }

    if (typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const [key, value] of Object.entries(record)) {
        const nextPriority = isPriority || key === "slide5";
        walk(value, nextPriority, key, depth + 1);
      }
    }
  };

  walk(root, false);
  return {
    priority: [...priorityImages, ...priorityVideos],
    rest,
  };
}

function waitForDisplayFont(timeoutMs = 1500): Promise<void> {
  if (typeof document === "undefined" || !("fonts" in document)) {
    return Promise.resolve();
  }

  const root = document.documentElement;
  const probe = document.createElement("span");
  probe.textContent = "Ag";
  probe.className = "font-display";
  probe.style.cssText =
    "position:fixed;left:-9999px;top:-9999px;font-size:48px;font-weight:800;visibility:hidden;";
  root.appendChild(probe);

  const family = getComputedStyle(probe).fontFamily;
  probe.remove();

  const loadPromise = Promise.allSettled([
    document.fonts.ready,
    family ? document.fonts.load(`800 48px ${family}`) : Promise.resolve(),
  ]).then(() => undefined);

  const timeoutPromise = new Promise<void>((resolve) => {
    window.setTimeout(resolve, timeoutMs);
  });

  return Promise.race([loadPromise, timeoutPromise]);
}

export function Wrapped() {
  const [[index, dir], setPosition] = useState<[number, number]>([0, 1]);
  const [audioModalOpen, setAudioModalOpen] = useState(true);
  const [introInputLocked, setIntroInputLocked] = useState(false);
  const [fontReady, setFontReady] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const preloadedMediaRef = useRef(false);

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
  const isNavBlocked = isBlockedByAudioModal || (isIntroSlide && introInputLocked);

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

  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  useEffect(() => {
    let cancelled = false;
    void waitForDisplayFont().then(() => {
      if (!cancelled) setFontReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isIntroSlide || audioModalOpen) {
      setIntroInputLocked(false);
      return;
    }

    setIntroInputLocked(true);
    const timer = window.setTimeout(() => {
      setIntroInputLocked(false);
    }, INTRO_LOCK_MS);

    return () => window.clearTimeout(timer);
  }, [isIntroSlide, audioModalOpen]);

  // Start async once-per-URL preloading immediately on mount (Slide 5 first).
  useEffect(() => {
    if (preloadedMediaRef.current) return;
    preloadedMediaRef.current = true;

    const { priority, rest } = collectMediaUrls(CONTENT);
    let cancelled = false;

    void (async () => {
      await preloadMediaBatchAsync(priority, {
        priority: "high",
        videoPreload: "auto",
        concurrency: 4,
      });
      if (cancelled) return;
      await preloadMediaBatchAsync(rest, {
        priority: "low",
        videoPreload: "metadata",
        concurrency: 3,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const go = useCallback(
    (step: number) => {
      if (isNavBlocked) return;
      setPosition(([i]) => [Math.min(last, Math.max(0, i + step)), step]);
    },
    [isNavBlocked, last],
  );

  const goNext = useCallback(() => {
    if (isNavBlocked) return;
    ensureMusicStarted();
    go(1);
  }, [ensureMusicStarted, go, isNavBlocked]);

  const replay = useCallback(() => {
    hasAutoStarted.current = false;
    userMuted.current = false;
    setIntroInputLocked(false);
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

  useEffect(() => {
    if (index >= 1 && !isBlockedByAudioModal) {
      ensureMusicStarted();
    }
  }, [index, isBlockedByAudioModal, ensureMusicStarted]);

  useEffect(() => {
    const isInsideAudioModal = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("[data-audio-modal]"));

    const onFirstGesture = (e: Event) => {
      if (isNavBlocked || isInsideAudioModal(e.target)) return;
      ensureMusicStarted();
    };

    const options = { capture: true } as const;
    window.addEventListener("pointerdown", onFirstGesture, options);
    window.addEventListener("keydown", onFirstGesture, options);

    return () => {
      window.removeEventListener("pointerdown", onFirstGesture, options);
      window.removeEventListener("keydown", onFirstGesture, options);
    };
  }, [ensureMusicStarted, isNavBlocked]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isNavBlocked) return;
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, goNext, isNavBlocked]);

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const onPointerDown = (e: PointerEvent) => {
    const insideModal =
      e.target instanceof Element && Boolean(e.target.closest("[data-audio-modal]"));
    if (!insideModal && !isNavBlocked) {
      ensureMusicStarted();
    }
    touchStart.current = { x: e.clientX, y: e.clientY };
    swiped.current = false;
  };

  const onPointerUp = (e: PointerEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || isNavBlocked) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      const step = dx < 0 ? 1 : -1;
      if (step > 0) {
        goNext();
      } else {
        go(-1);
      }
    }
  };

  const onPointerCancel = () => {
    touchStart.current = null;
    swiped.current = false;
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    if (isNavBlocked) return;
    if ((e.target as HTMLElement).closest("button, a, [data-audio-modal]")) return;
    const box = e.currentTarget.getBoundingClientRect();
    const step = e.clientX - box.left < box.width * 0.35 ? -1 : 1;
    if (step > 0) {
      goNext();
    } else {
      go(-1);
    }
  };

  const slide = SLIDES[index] ?? SLIDES[0];
  if (!slide) return null;
  const Slide = slide.Component;

  return (
    <MotionConfig reducedMotion="user">
      <main className="fixed inset-0 grid h-dvh place-items-center overflow-hidden bg-ink font-sans">
        <div
          ref={stageRef}
          data-testid="wrapped-stage"
          data-slide={slide.id}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onClick={onClick}
          className={`${slide.theme} relative h-full w-full touch-pan-y select-none overflow-hidden bg-slide-bg text-slide-fg transition-colors duration-500 sm:h-[min(100dvh-2rem,56rem)] sm:max-w-[26rem] sm:rounded-[2.25rem]`}
        >
          <AnimatePresence>
            {isIntroSlide && introInputLocked && !audioModalOpen && (
              <motion.div
                key="intro-input-guard"
                aria-hidden
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, pointerEvents: "none" }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute inset-0 z-30"
              />
            )}
          </AnimatePresence>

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
                  next={goNext}
                  replay={replay}
                  musicOn={playing}
                  setMusic={setMusic}
                  musicTrack={track}
                  audioModalOpen={audioModalOpen}
                  fontReady={fontReady}
                  onAudioModalDismiss={(enableMusic = true) => handleAudioModalDismiss(enableMusic)}
                  onEnterFullscreen={enterFullscreen}
                />
              </motion.section>
            )}
          </AnimatePresence>

          <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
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

          <nav className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {!isIntroSlide ? (
              <motion.button
                type="button"
                onClick={() => go(-1)}
                disabled={isNavBlocked}
                aria-label="Previous slide"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{
                  opacity: isNavBlocked ? 0 : 1,
                  scale: isNavBlocked ? 0.85 : 1,
                }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto grid size-10 place-items-center rounded-full bg-slide-fg/15 hover:scale-110 active:scale-95 disabled:pointer-events-none"
              >
                <ChevronLeft className="size-5" />
              </motion.button>
            ) : (
              <div className="size-10" aria-hidden />
            )}

            <span className="text-xs font-bold tabular-nums text-slide-fg/60">
              {index + 1} / {SLIDES.length}
            </span>

            {!isIntroSlide && index < last ? (
              <motion.button
                type="button"
                onClick={goNext}
                disabled={isNavBlocked}
                aria-label="Next slide"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{
                  opacity: isNavBlocked ? 0 : 1,
                  scale: isNavBlocked ? 0.85 : 1,
                }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-auto grid size-10 place-items-center rounded-full bg-slide-fg/15 hover:scale-110 active:scale-95 disabled:pointer-events-none"
              >
                <ChevronRight className="size-5" />
              </motion.button>
            ) : (
              <div className="size-10" aria-hidden />
            )}
          </nav>
        </div>
      </main>
    </MotionConfig>
  );
}