import { useEffect, useCallback, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Download, Heart, Pause, Play, RotateCcw, SkipBack, SkipForward, Share2 } from "lucide-react";
import { CONTENT, RELATIONSHIP_MILESTONES, getMinutesSince } from "@/lib/wrapped-content";
import { canShareFile, deliverFile, shareFile } from "@/lib/download";
import { DualMinutesCounter } from "./DualMinutesCounter";
import { AudioReminderModal } from "./audio-prompt-modal";
import type { MusicTrack } from "./use-music";
import { CTA_STAGGER_MS, INTRO_LOCK_MS } from "./Wrapped";
import { CachedPhoto } from "./cached-photo";
import { Slide5Video } from "./slide5-video";
import { isVideoUrl } from "./media-cache";

/* All text, dates, the song and the photos come from src/lib/wrapped-content.ts */

export type SlideProps = {
  next: () => void;
  replay: () => void;
  onEnterFullscreen?: () => void;
  musicOn: boolean;
  setMusic: (on: boolean) => void;
  musicTrack?: MusicTrack;
  audioModalOpen?: boolean;
  onAudioModalDismiss?: (enableMusic?: boolean) => void;
  fontReady?: boolean;
};

const EASE = [0.22, 1, 0.36, 1] as const;

const SLIDE_FRAME =
  "relative flex h-full min-h-0 w-full flex-col overflow-y-auto overscroll-contain px-5 pt-12 pb-16 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Words that slide up one after another. */
function Kinetic({
  text,
  className,
  delay = 0,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      {text.split(" ").map((word, i) => (
        <span
          key={`${word}-${i}`}
          aria-hidden
          className="-mb-[0.15em] mr-[0.25em] inline-block overflow-hidden pb-[0.15em] align-bottom"
        >
          <motion.span
            className="inline-block"
            initial={{ y: "140%", rotate: 8, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            transition={{
              y: { delay: delay + i * 0.07, duration: 1, ease: EASE },
              rotate: { delay: delay + i * 0.07, duration: 1, ease: EASE },
              opacity: { delay: delay + i * 0.07, duration: 0.01 },
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

function FadeUp({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.6, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <FadeUp className="mb-2.5 inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-slide-accent px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-slide-on-accent">
      {children}
    </FadeUp>
  );
}

const PREPARING_CAPTIONS = [
  "Preparing your wrapped…",
  "Counting every late-night laugh…",
  "Queuing up your favorite memories…",
  "Almost ready for you…",
] as const;

/* ============================ SLIDE 1 — INTRO ============================ */
export function IntroSlide({
  next,
  setMusic,
  audioModalOpen = true,
  fontReady = true,
  onAudioModalDismiss,
  onEnterFullscreen,
}: SlideProps) {
  const [ctaReady, setCtaReady] = useState(false);
  const [captionIndex, setCaptionIndex] = useState(0);

  useEffect(() => {
    if (audioModalOpen || !fontReady) {
      setCtaReady(false);
      setCaptionIndex(0);
      return;
    }

    const timer = window.setTimeout(() => {
      setCtaReady(true);
    }, INTRO_LOCK_MS + CTA_STAGGER_MS);

    return () => window.clearTimeout(timer);
  }, [audioModalOpen, fontReady]);

  useEffect(() => {
    if (audioModalOpen || !fontReady || ctaReady) {
      return;
    } 

    const totalWait = INTRO_LOCK_MS + CTA_STAGGER_MS;
    const stepMs = Math.max(900, Math.floor(totalWait / PREPARING_CAPTIONS.length));

    const id = window.setInterval(() => {
      setCaptionIndex((i) => {
        if (i >= PREPARING_CAPTIONS.length - 1) {
          window.clearInterval(id);
          return i;
        }
        return i + 1;
      });
    }, stepMs);

    return () => window.clearInterval(id);
  }, [audioModalOpen, fontReady, ctaReady]);

  const activeCaption =
    PREPARING_CAPTIONS[Math.min(captionIndex, Math.max(0, PREPARING_CAPTIONS.length - 1))] ??
    "Preparing your wrapped...";

  return (
    <div className="relative flex h-full flex-col justify-end px-6 pb-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -top-[4.75rem] inset-x-0 overflow-hidden"
      >
        <motion.div
          className="absolute -right-24 -top-16 size-64 rounded-full bg-slide-accent"
          animate={{ scale: [1, 1.12, 1], x: [0, -16, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -left-16 top-24 size-32 bg-slide-pop"
          animate={{ rotate: [12, 102, 12] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute right-8 top-[38%] size-16 rounded-full border-[10px] border-deep-blue"
          animate={{ y: [0, -22, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute left-1/3 top-16 h-5 w-28 rounded-full bg-rose"
          animate={{ rotate: [-20, 20, -20], x: [0, 20, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -bottom-24 -right-20 size-44 rounded-[2.5rem] bg-deep-blue"
          animate={{ rotate: [0, -45, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      {!audioModalOpen && fontReady && (
        <div className="relative min-w-0">
          <h1 className="max-w-full overflow-x-clip font-display text-[clamp(1.85rem,8.6vw,2.65rem)] font-extrabold leading-[1.02] tracking-tight">
            <Kinetic text={`Your ${CONTENT.year} Wrapped:`} />
            <br />
            <Kinetic text={`${CONTENT.name} Edition`} delay={0.3} className="text-slide-accent" />
          </h1>

          <FadeUp delay={0.9} className="mt-5 max-w-xs text-lg font-semibold leading-snug">
            {CONTENT.intro.question}
          </FadeUp>

          <div className="mt-7 flex h-14 items-center">
            <AnimatePresence mode="wait">
              {!ctaReady ? (
                <motion.div
                  key="preparing"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className="inline-flex items-center gap-2.5 text-sm font-bold tracking-wide text-slide-fg/75"
                >
                  <span className="relative flex size-2.5 shrink-0">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-slide-pop opacity-75" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-slide-pop" />
                  </span>

                  <AnimatePresence mode="wait">
                    <motion.span
                      key={activeCaption}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                    >
                      {activeCaption}
                    </motion.span>
                  </AnimatePresence>
                </motion.div>
              ) : (
                <motion.button
                  key="cta"
                  type="button"
                  initial={{ opacity: 0, y: 12, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  onClick={() => {
                    setMusic(true);
                    next();
                  }}
                  className="inline-flex h-14 items-center gap-2 rounded-full bg-slide-pop px-9 font-display text-lg font-extrabold text-ink transition-transform duration-200 hover:scale-105 active:scale-95"
                >
                  {CONTENT.intro.button}
                  <Heart className="size-5 fill-current" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      <AudioReminderModal
        open={audioModalOpen}
        onEnterFullscreen={onEnterFullscreen}
        onDismiss={() => onAudioModalDismiss?.(true)}
      />
    </div>
  );
}

/* ====================== SLIDE 2 — MINUTES TOGETHER ======================= */
function MinutesSlide() {
  return (
    <div className={`${SLIDE_FRAME} items-center justify-center`}>
      <div className="mb-3 text-center">
        <h2 className="whitespace-nowrap font-display text-[clamp(1.4rem,6vw,1.85rem)] font-extrabold leading-tight tracking-tight text-slide-fg">
          Time Together
        </h2>
        <p className="mt-1 font-display text-sm font-bold tracking-wide text-slide-fg/70">
          Last Forever
        </p>
      </div>

      <div className="w-full max-w-[340px]">
        <DualMinutesCounter />
      </div>
    </div>
  );
}

/* ========================= SLIDE 3 — TOP DATES =========================== */
const PILL_COLORS = [
  "bg-ink text-cream ring-1 ring-cream/15",
  "bg-deep-blue text-cream ring-1 ring-cream/15",
  "bg-cream text-ink ring-1 ring-ink/15",
  "bg-rose text-ink ring-1 ring-ink/15",
  "bg-baby-blue text-ink ring-1 ring-ink/15",
];

const PILL_EMOJIS = ["🌶️🥵", "🍵", "🏃", "📸", "📱"];

function TopDatesSlide() {
  return (
    <div className={`${SLIDE_FRAME} justify-center`}>
      <Eyebrow>Top dates</Eyebrow>
      <h2 className="mb-3 font-display text-[clamp(1.45rem,6.6vw,2rem)] font-extrabold leading-[1.04]">
        <Kinetic text="Your top genres of us" />
      </h2>

      <ol className="space-y-2">
        {CONTENT.topDates.map((date, i) => {
          const isTop = i === 0;
          const isTail = i >= 3;
          const emoji = PILL_EMOJIS[i % PILL_EMOJIS.length];

          return (
            <li
              key={date}
              className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-2"
            >
              <motion.span
                className={`text-center font-display font-extrabold leading-none tabular-nums ${
                  isTop ? "text-3xl" : "text-2xl"
                } ${isTail ? "opacity-75" : "opacity-100"}`}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: isTail ? 0.75 : 1, x: 0 }}
                transition={{ delay: 0.32 + i * 0.1, duration: 0.4, ease: EASE }}
              >
                {i + 1}
              </motion.span>

              <motion.div
                initial={{ opacity: 0, x: -32 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.1, duration: 0.48, ease: EASE }}
              >
                <motion.div
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2 font-bold leading-snug shadow-sm will-change-transform ${
                    isTop ? "text-xs sm:text-sm" : "text-[11px] sm:text-xs"
                  } ${PILL_COLORS[i % PILL_COLORS.length] ?? ""}`}
                  animate={{
                    y: [0, -3, 0],
                    rotate: i % 2 === 0 ? [-1, -0.3, -1] : [1, 0.3, 1],
                  }}
                  transition={{
                    duration: 3.6 + i * 0.35,
                    delay: 0.85 + i * 0.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  whileTap={{ scale: 0.97 }}
                >
                  <span>{date}</span>
                  {emoji && (
                    <span aria-hidden className="shrink-0 text-sm leading-none">
                      {emoji}
                    </span>
                  )}
                </motion.div>
              </motion.div>
            </li>
          );
        })}
      </ol>

      <FadeUp
        delay={1.05}
        className="mt-4 text-center text-xs font-semibold text-slide-fg/60"
      >
        Unofficial stats · 2026 edition
      </FadeUp>
    </div>
  );
}

/* ========================== SLIDE 4 — TOP SONG =========================== */
function parseDurationToSeconds(length: string): number {
  const [rawMins, rawSecs] = length.split(":");
  const mins = Number(rawMins);
  const secs = Number(rawSecs);
  if (
    Number.isInteger(mins) &&
    Number.isInteger(secs) &&
    mins >= 0 &&
    secs >= 0 &&
    secs < 60
  ) {
    return mins * 60 + secs;
  }
  return 248;
}

function formatSeconds(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function CollectorVinylDisc({
  cover,
  spindleClassName = "size-2 ring-1 ring-cream/50",
  spinning = false,
}: {
  cover: string;
  spindleClassName?: string;
  spinning?: boolean;
}) {
  return (
    <div
      className={`${spinning ? "vinyl-spin " : ""}relative size-full rounded-full bg-[#0f172a] shadow-lg ring-2 ring-baby-blue/85`}
      style={spinning ? { animationPlayState: "running" } : undefined}
    >
      <div
        aria-hidden
        className="absolute inset-[6%] rounded-full"
        style={{
          background:
            "repeating-radial-gradient(circle, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 4px)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-[13%] rounded-full border border-baby-blue/45"
      />
      <div className="absolute inset-[32%] overflow-hidden rounded-full ring-2 ring-cream/80">
        <CachedPhoto src={cover} alt="" className="size-full object-cover" />
      </div>
      <div
        aria-hidden
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ${spindleClassName}`}
      />
    </div>
  );
}

export function SongSlide({ musicOn, setMusic, musicTrack, next }: SlideProps) {
  const { song } = CONTENT;
  const [revealed, setRevealed] = useState(false);
  const restartTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (restartTimer.current !== null) {
        window.clearTimeout(restartTimer.current);
      }
    };
  }, []);

  const fallbackDuration = parseDurationToSeconds(song.length);
  const durationSec =
    musicTrack?.durationSec && musicTrack.durationSec > 0
      ? musicTrack.durationSec
      : fallbackDuration;
  const elapsedSec = Math.min(durationSec, Math.max(0, musicTrack?.currentTimeSec ?? 0));
  const progress = durationSec > 0 ? elapsedSec / durationSec : 0;

  const handleRestart = () => {
    if (restartTimer.current !== null) {
      window.clearTimeout(restartTimer.current);
    }
    setMusic(false);
    restartTimer.current = window.setTimeout(() => {
      restartTimer.current = null;
      setMusic(true);
    }, 520);
  };

  return (
    <div className={`${SLIDE_FRAME} justify-center`}>
      <Eyebrow>Top song</Eyebrow>

      <AnimatePresence mode="wait" initial={false}>
        {!revealed ? (
          <motion.div
            key="sleeve-preview"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.72, y: -12 }}
            transition={{ duration: 0.34, ease: EASE }}
            className="flex flex-col items-center"
          >
            <style>{`
              @keyframes sleeveShake2s {
                0%, 77.5% { transform: rotate(0deg); }
                80% { transform: rotate(-5deg); }
                84% { transform: rotate(5deg); }
                88% { transform: rotate(-4deg); }
                92% { transform: rotate(4deg); }
                96% { transform: rotate(-2deg); }
                100% { transform: rotate(0deg); }
              }
              .sleeve-shake-2s {
                animation: sleeveShake2s 2s ease-in-out infinite;
                transform-origin: center;
              }
            `}</style>

            <div className="sleeve-shake-2s w-full max-w-[min(56vw,13.5rem,28dvh)]">
              <motion.button
                type="button"
                onClick={() => setRevealed(true)}
                aria-label={`Reveal music player for ${song.title}`}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.2, ease: EASE }}
                className="relative mx-auto aspect-square w-full overflow-hidden rounded-[4px] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.7),4px_0_14px_rgba(0,0,0,0.4)] ring-1 ring-inset ring-white/20"
              >
                <CachedPhoto
                  src={song.cover}
                  alt={`Cover art for ${song.title}`}
                  className="size-full object-cover"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-ink/20 via-transparent to-cream/25"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/35 to-transparent"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-2 left-2 rounded bg-ink/65 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-cream/85 backdrop-blur-[2px]"
                >
                  LP · 26
                </span>
              </motion.button>
            </div>

            <motion.p
              aria-hidden
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: [0.45, 0.9, 0.45], y: [0, -2, 0] }}
              transition={{
                opacity: { delay: 0.5, duration: 2.4, repeat: Infinity, ease: "easeInOut" },
                y: { delay: 0.5, duration: 2.4, repeat: Infinity, ease: "easeInOut" },
              }}
              className="pointer-events-none mt-4 text-center text-sm font-bold tracking-wide text-slide-fg/75"
            >
              Tap the album
            </motion.p>
          </motion.div>
        ) : (
          <motion.div
            key="music-player"
            initial={{ opacity: 0, scale: 1.04, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.42, ease: EASE }}
            className="flex flex-col"
          >
            <div className="rounded-3xl bg-slide-fg/10 p-4">
              <div className="relative mx-auto aspect-[16/10] w-full max-w-[min(52vw,12rem,19dvh)]">
                <motion.div
                  aria-hidden
                  className="absolute right-0 top-1/2 z-0 aspect-square h-[92%] -translate-y-1/2"
                  initial={{ x: "-48%", opacity: 0 }}
                  animate={{
                    x: musicOn ? "14%" : "0%",
                    opacity: 1,
                  }}
                  transition={{
                    x: { delay: 0.2, duration: 0.85, ease: EASE },
                    opacity: { delay: 0.12, duration: 0.4, ease: EASE },
                  }}
                >
                  <CollectorVinylDisc cover={song.cover} spinning={musicOn} />
                </motion.div>

                <div className="absolute left-0 top-0 z-10 aspect-square h-full overflow-hidden rounded-[3px] shadow-[0_18px_32px_-10px_rgba(0,0,0,0.65),4px_0_12px_rgba(0,0,0,0.4)] ring-1 ring-inset ring-white/20">
                  <CachedPhoto
                    src={song.cover}
                    alt={`Cover art for ${song.title}`}
                    className="size-full object-cover"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-ink/20 via-transparent to-cream/25"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/35 to-transparent"
                  />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-ink/65 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.18em] text-cream/85 backdrop-blur-[2px]"
                  >
                    LP · 26
                  </span>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg font-extrabold leading-tight">{song.title}</p>
                  <p className="text-sm font-semibold text-slide-fg/70">{song.artist}</p>
                </div>
                <div aria-hidden className="flex h-6 shrink-0 items-end gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <motion.span
                      key={i}
                      className="w-1.5 origin-bottom rounded-full bg-slide-accent"
                      style={{ height: "100%" }}
                      animate={musicOn ? { scaleY: [0.3, 1, 0.5, 0.9, 0.3] } : { scaleY: 0.25 }}
                      transition={{
                        duration: 1.1,
                        repeat: Infinity,
                        delay: i * 0.17,
                        ease: "easeInOut",
                      }}
                    />
                  ))}
                </div>
              </div>

              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={Math.round(durationSec)}
                aria-valuenow={Math.round(elapsedSec)}
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-slide-fg/20"
              >
                <div
                  className="h-full origin-left rounded-full bg-slide-accent transition-[width] duration-75 ease-linear"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-[11px] font-semibold tabular-nums text-slide-fg/60">
                <span>{formatSeconds(elapsedSec)}</span>
                <span>{formatSeconds(durationSec)}</span>
              </div>

              <div className="mt-2 flex items-center justify-center gap-6">
                <button
                  type="button"
                  aria-label="Restart song"
                  onClick={handleRestart}
                  className="grid size-8 place-items-center rounded-full text-slide-fg/65 transition-colors hover:text-slide-fg"
                >
                  <SkipBack className="size-4 fill-current" />
                </button>
                <button
                  type="button"
                  aria-label={musicOn ? "Pause music" : "Play music"}
                  onClick={() => setMusic(!musicOn)}
                  className="grid size-11 place-items-center rounded-full bg-slide-fg text-slide-bg transition-transform hover:scale-105 active:scale-95"
                >
                  {musicOn ? (
                    <Pause className="size-5 fill-current" />
                  ) : (
                    <Play className="size-5 translate-x-0.5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={next}
                  className="grid size-8 place-items-center rounded-full text-slide-fg/65 transition-colors hover:text-slide-fg"
                >
                  <SkipForward className="size-4 fill-current" />
                </button>
              </div>
            </div>

            <p className="mt-3.5 font-display text-[clamp(1rem,4.4vw,1.3rem)] font-extrabold leading-snug">
              <Kinetic text={CONTENT.song.caption} delay={0.38} />
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ======================= SLIDE 5 — PHOTO & VIDEO MEMORIES ======================== */
const STACK_ROTATION = [-3, 5, -7, 8];

type MemoryItem = {
  src: string;
  poster?: string | undefined;
  caption: string;
  date: string;
  type?: "photo" | "video" | undefined;
};

function isVideoMemory(src: string, type?: string): boolean {
  if (type === "video") return true;
  return isVideoUrl(src);
}

function MemoriesSlide() {
  const memories = CONTENT.memories as readonly MemoryItem[];
  const [order, setOrder] = useState(() => memories.map((_, i) => i));

  const top = order[0] ?? 0;
  const cycle = () =>
    setOrder((o) => (o.length > 1 ? [...o.slice(1), ...o.slice(0, 1)] : o));

  return (
    <div className={`${SLIDE_FRAME} justify-center`}>
      <Eyebrow>Your top moments</Eyebrow>
      <h2 className="font-display text-[clamp(1.6rem,7.5vw,2.35rem)] font-extrabold leading-none">
        <Kinetic text="Moments on repeat" />
      </h2>

      <button
        type="button"
        onClick={cycle}
        aria-label="Show next memory"
        className="relative mx-auto mt-4 block aspect-[4/5] w-[min(64vw,15.5rem,31dvh)] shrink-0 cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slide-accent"
      >
        {memories.map((m, i) => {
          const pos = order.indexOf(i);
          const isTop = pos === 0;
          const isVideo = isVideoMemory(m.src, m.type);

          return (
            <motion.figure
              key={m.src}
              className="absolute inset-0 flex flex-col rounded-md bg-cream p-2.5 pb-2 text-left text-ink shadow-2xl ring-1 ring-ink/10"
              initial={{ opacity: 0, y: 80, rotate: 0 }}
              animate={{
                opacity: 1,
                y: pos * -7,
                rotate: STACK_ROTATION[pos % STACK_ROTATION.length] ?? 0,
                scale: 1 - pos * 0.04,
                zIndex: memories.length - pos,
              }}
              transition={{
                type: "spring",
                stiffness: 220,
                damping: 22,
                delay: isTop ? 0 : 0.03 * pos,
              }}
            >
              {isVideo ? (
                <Slide5Video
                  src={m.src}
                  poster={m.poster}
                  active={isTop}
                  className="min-h-0 w-full flex-1 rounded-sm"
                />
              ) : (
                <CachedPhoto
                  src={m.src}
                  alt={m.caption}
                  className="min-h-0 w-full flex-1 rounded-sm object-cover"
                />
              )}

              <figcaption className="pt-1.5">
                <span className="block text-[0.6rem] font-extrabold uppercase tracking-widest text-deep-blue">
                  {m.date}
                </span>
                <span className="line-clamp-2 break-words text-xs font-bold leading-snug">
                  {m.caption}
                </span>
              </figcaption>
            </motion.figure>
          );
        })}
      </button>

      <div className="mt-4 flex items-center justify-center gap-1.5">
        {memories.map((m, i) => (
          <span
            key={m.src}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === top ? "w-5 bg-slide-fg" : "w-1.5 bg-slide-fg/30"
            }`}
          />
        ))}
      </div>
      <p className="mt-2 text-center text-xs font-bold text-slide-fg/70">
        Tap the card for the next one
      </p>
    </div>
  );
}

/* ============================ SLIDE 6 — AURA ============================= */
const BLUR_WORDS_REGEX =
  /\b(?:soulmate(?:\s+blur(?:r)?y)?|blur(?:r)?y|chaotic\s+good)\b/gi;
const CHAOTIC_GOOD_SPLIT_REGEX = /(?<!\w)chaotic\s+good(?!\w)/i;
const TRAILING_PUNCT_REGEX = /([.!?;:…]+)$/;

const TRAIT_COLOR_OVERRIDES: Record<string, { text: string; bar: string }> = {
  "chaotic good": {
    text: "text-pink-300",
    bar: "bg-pink-300",
  },
};

function getBlurTiming(allBarsDoneAt: number) {
  const clearDuration = 0.75;
  const totalDuration = allBarsDoneAt + clearDuration;
  const holdFraction = Math.min(
    0.99,
    Math.max(0, allBarsDoneAt / totalDuration),
  );
  return { totalDuration, holdFraction };
}

function BlurredGlyph({
  children,
  allBarsDoneAt,
  className = "",
}: {
  children: React.ReactNode;
  allBarsDoneAt: number;
  className?: string;
}) {
  const { totalDuration, holdFraction } = getBlurTiming(allBarsDoneAt);

  return (
    <motion.span
      className={`inline-block will-change-[filter,opacity] ${className}`}
      initial={{ opacity: 0.75, filter: "blur(6px)" }}
      animate={{
        opacity: [0.75, 0.75, 1],
        filter: ["blur(6px)", "blur(6px)", "blur(0px)"],
      }}
      transition={{
        duration: totalDuration,
        times: [0, holdFraction, 1],
        ease: EASE,
      }}
    >
      {children}
    </motion.span>
  );
}

function renderBlurredText(
  text: string,
  delay: number,
  className: string,
  allBarsDoneAt: number,
  trailingPunct = "",
  punctClassName = className,
  blurPunct = false,
) {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(BLUR_WORDS_REGEX)) {
    const start = match.index ?? 0;
    const hit = match[0];

    if (start > lastIndex) {
      parts.push(
        <Kinetic
          key={`plain-${lastIndex}`}
          text={text.slice(lastIndex, start)}
          delay={delay}
          className={className}
        />,
      );
    }

    parts.push(
      <BlurredGlyph
        key={`blur-${start}`}
        allBarsDoneAt={allBarsDoneAt}
        className={className}
      >
        {hit}
      </BlurredGlyph>,
    );

    lastIndex = start + hit.length;
  }

  if (lastIndex < text.length) {
    parts.push(
      <span key={`tail-${lastIndex}`} className="whitespace-nowrap">
        <Kinetic
          text={text.slice(lastIndex)}
          delay={delay + (parts.length > 0 ? 0.12 : 0)}
          className={className}
        />
      </span>,
    );
  }

  if (trailingPunct) {
    const punctNode = (
      <Kinetic
        text={trailingPunct}
        delay={delay + (parts.length > 0 ? 0.12 : 0)}
        className={punctClassName}
      />
    );

    parts.push(
      <span key="punct" className="whitespace-nowrap">
        {blurPunct ? (
          <BlurredGlyph
            allBarsDoneAt={allBarsDoneAt}
            className={punctClassName}
          >
            {punctNode}
          </BlurredGlyph>
        ) : (
          punctNode
        )}
      </span>,
    );
  }

  return <>{parts}</>;
}

function renderAuraValue(value: string, allBarsDoneAt: number) {
  const match = CHAOTIC_GOOD_SPLIT_REGEX.exec(value);
  if (!match || match.index === undefined) {
    return renderBlurredText(value, 0.3, "text-slide-accent", allBarsDoneAt);
  }

  const rawBefore = value.slice(0, match.index);
  const hit = match[0];
  const rawAfter = value.slice(match.index + hit.length);

  const ampMatch = /(?:^|\s)(&)(\s*)$/.exec(rawBefore);
  const leadText = ampMatch
    ? rawBefore.slice(0, ampMatch.index).trimEnd()
    : rawBefore.trimEnd();
  const hasAmp = Boolean(ampMatch);

  const trailingMatch = TRAILING_PUNCT_REGEX.exec(rawAfter);
  const trailingPunct = trailingMatch?.[1] ?? "";
  const afterText = trailingPunct
    ? rawAfter.slice(0, -trailingPunct.length)
    : rawAfter;

  const hasAfterText = afterText.trim().length > 0;

  return (
    <>
      {leadText &&
        renderBlurredText(leadText, 0.3, "text-slide-accent", allBarsDoneAt)}
      {hasAmp && (
        <>
          {leadText && " "}
          <span className="whitespace-nowrap !text-slide-fg">
            <BlurredGlyph
              allBarsDoneAt={allBarsDoneAt}
              className="!text-slide-fg"
            >
              <Kinetic text="&" delay={0.32} className="!text-slide-fg" />
            </BlurredGlyph>
          </span>{" "}
        </>
      )}
      <span className="relative inline-flex items-center justify-center whitespace-nowrap !text-pink-300">
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -inset-x-3 -inset-y-1.5 -z-10 rounded-full bg-pink-400/45 blur-xl"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: [0.35, 0.85, 0.45], scale: [0.92, 1.12, 1] }}
          transition={{
            delay: allBarsDoneAt,
            duration: 2.3,
            repeat: Infinity,
            repeatType: "mirror",
            ease: "easeInOut",
          }}
        />
        {renderBlurredText(hit, 0.35, "!text-pink-300", allBarsDoneAt)}
      </span>
      {hasAfterText
        ? renderBlurredText(
            afterText,
            0.4,
            "text-slide-accent",
            allBarsDoneAt,
            trailingPunct,
            "!text-slide-fg",
            true,
          )
        : trailingPunct && (
            <span className="whitespace-nowrap !text-slide-fg">
              <BlurredGlyph
                allBarsDoneAt={allBarsDoneAt}
                className="!text-slide-fg"
              >
                <Kinetic
                  text={trailingPunct}
                  delay={0.42}
                  className="!text-slide-fg"
                />
              </BlurredGlyph>
            </span>
          )}
    </>
  );
}

function AuraSlide() {
  const { aura } = CONTENT;
  const count = Math.max(1, aura.traits.length);
  const baseDelay = 0.35;
  const barDuration = 0.55;
  // Target ~7s total from slide entry to the final bar completing
  const itemStep = Math.max(
    0.45,
    (7.0 - baseDelay - barDuration - 0.16) / count,
  );

  // Rank indices from lowest percent to highest (ties broken by original index)
  const revealRankByIndex = new Map<number, number>();
  aura.traits
    .map((trait, index) => ({ trait, index }))
    .sort((a, b) => a.trait.percent - b.trait.percent || a.index - b.index)
    .forEach((entry, rank) => {
      revealRankByIndex.set(entry.index, rank);
    });

  const lastBarDelay = baseDelay + Math.max(0, count - 1) * itemStep + 0.16;
  const allBarsDoneAt = lastBarDelay + barDuration;

  return (
    <div className={`${SLIDE_FRAME} justify-center`}>
      <div
        aria-hidden
        className="relative mx-auto mb-2.5 size-[min(24vw,5.5rem,10dvh)] shrink-0"
      >
        <motion.div
          className="aura-orb transform-gpu absolute -inset-8 rounded-full opacity-55 blur-2xl will-change-transform [mask-image:radial-gradient(circle,black_35%,transparent_72%)]"
          animate={{ rotate: 360, scale: [1, 1.08, 1] }}
          transition={{
            rotate: { duration: 16, repeat: Infinity, ease: "linear" },
            scale: { duration: 5, repeat: Infinity, ease: "easeInOut" },
          }}
        />
        <motion.div
          className="aura-orb transform-gpu absolute inset-0 rounded-full blur-md will-change-transform"
          animate={{ rotate: -360 }}
          transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
        />
      </div>

      <Eyebrow>{aura.label}</Eyebrow>
      <h2 className="mt-0.5 overflow-visible font-display text-[clamp(1.2rem,5.2vw,1.75rem)] font-extrabold leading-[1.04] tracking-tight">
        {renderBlurredText(aura.lead, 0.15, "", allBarsDoneAt)}
        <br />
        {renderAuraValue(aura.value, allBarsDoneAt)}
      </h2>

      <ul className="mt-2.5 space-y-1.5">
        {aura.traits.map((t, i) => {
          const clampedPercent = Math.min(100, Math.max(0, t.percent));
          const barWidth =
            clampedPercent === 0 ? 0 : Math.max(clampedPercent, 2);
          const override =
            TRAIT_COLOR_OVERRIDES[t.label.trim().toLowerCase()];
          const valueColorClass = override?.text ?? "text-slide-pop";
          const barColorClass = override?.bar ?? "bg-slide-pop";

          const revealRank = revealRankByIndex.get(i) ?? i;
          const rowDelay = baseDelay + revealRank * itemStep;
          const barDelay = rowDelay + 0.16;

          return (
            <motion.li
              key={`${t.label}-${i}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: barDelay,
                duration: 0.25,
                ease: EASE,
              }}
            >
              <div className="flex items-baseline justify-between gap-3 font-display font-extrabold">
                <span className="text-xs leading-none sm:text-sm">
                  {t.label}
                </span>
                <span
                  className={`text-base leading-none tabular-nums ${valueColorClass}`}
                >
                  {t.percent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={t.label}
                aria-valuenow={clampedPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-1 h-1.5 overflow-hidden rounded-full bg-slide-fg/15"
              >
                <motion.div
                  className={`h-full rounded-full ${barColorClass}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${barWidth}%` }}
                  transition={{
                    delay: barDelay,
                    duration: barDuration,
                    ease: EASE,
                  }}
                />
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}

/* ========================= SLIDE 7 — SUMMARY CARD ======================== */
type CardImage =
  | { status: "preparing" }
  | { status: "ready"; blob: Blob }
  | { status: "failed" };

function traceRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

async function renderCardTo9x16Png(
  cardEl: HTMLElement,
  titleText: string,
): Promise<Blob | null> {
  await document.fonts.ready;
  const { default: html2canvas } = await import("html2canvas-pro");

  const captured = await html2canvas(cardEl, {
    scale: 2,
    useCORS: true,
    backgroundColor: null,
    logging: false,
  });

  function drawBlurFlower(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    petalColor: string,
    centerColor: string,
  ) {
    ctx.save();
    ctx.translate(cx, cy);

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.fillStyle = petalColor;
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.55, radius * 0.34, radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = centerColor;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const out = document.createElement("canvas");
  out.width = 1080;
  out.height = 1920;
  const ctx = out.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, "#f5c2dc");
  grad.addColorStop(0.55, "#e8d5f5");
  grad.addColorStop(1, "#c7defa");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);
  drawBlurFlower(ctx, 970, 210, 170, "rgba(236, 72, 153, 0.55)", "rgba(96, 165, 250, 0.7)");
  drawBlurFlower(ctx, 190, 1620, 185, "rgba(59, 130, 246, 0.58)", "rgba(244, 114, 182, 0.72)");

  const maxW = 1080 - 160;
  const maxH = 1920 - 520;
  const scale = Math.min(maxW / captured.width, maxH / captured.height);
  const drawW = captured.width * scale;
  const drawH = captured.height * scale;
  const dx = (1080 - drawW) / 2;
  const titleAreaHeight = Math.max(108, Math.round(scale * 68));
  const dy = 110 + titleAreaHeight + (maxH - drawH) / 2;

  const headerEl = document.querySelector<HTMLElement>("[data-testid='wrapped-header']");
  const headerStyle = headerEl ? getComputedStyle(headerEl) : getComputedStyle(cardEl);
  const displayFont =
    getComputedStyle(document.body).getPropertyValue("--font-display").trim() ||
    headerStyle.fontFamily;
  const baseFontPx = parseFloat(headerStyle.fontSize || "20") || 20;
  const titlePx = Math.max(44, Math.round(baseFontPx * scale * 1.25));

  ctx.fillStyle = "#0f1d3a";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `${headerStyle.fontWeight || "800"} ${titlePx}px ${displayFont}, system-ui, sans-serif`;
  ctx.fillText(titleText, dx, 110 + titleAreaHeight / 2);

  const cardRadiusPx = Math.max(24, Math.round(24 * scale));

  ctx.save();
  ctx.shadowColor = "rgba(15, 29, 58, 0.35)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = "#0f1d3a";
  traceRoundRect(ctx, dx, dy, drawW, drawH, cardRadiusPx);
  ctx.fill();
  ctx.restore();

  ctx.save();
  traceRoundRect(ctx, dx, dy, drawW, drawH, cardRadiusPx);
  ctx.clip();
  ctx.drawImage(captured, dx, dy, drawW, drawH);
  ctx.restore();

  const footerY = Math.min(1920 - 84, dy + drawH + 68);
  const footerFontPx = Math.max(32, Math.round(scale * 20));

  ctx.save();
  ctx.fillStyle = "rgba(15, 29, 58, 0.68)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${footerFontPx}px ${displayFont}, system-ui, sans-serif`;
  ctx.fillText("Top 0.01% of my year", 540, footerY);
  ctx.restore();

  return new Promise<Blob | null>((resolve) => {
    try {
      out.toBlob((blob) => resolve(blob), "image/png");
    } catch {
      resolve(null);
    }
  });
}

function BlurFlower({
  className,
  petalColor,
  centerColor,
}: {
  className?: string;
  petalColor: string;
  centerColor: string;
}) {
  return (
    <svg
      viewBox="0 0 160 160"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className ?? ""}`}
    >
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <ellipse
          key={angle}
          cx="80"
          cy="40"
          rx="26"
          ry="40"
          fill={petalColor}
          transform={`rotate(${angle} 80 80)`}
        />
      ))}
      <circle cx="80" cy="80" r="24" fill={centerColor} />
    </svg>
  );
}

export function SummarySlide({ replay }: SlideProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const captureIdRef = useRef(0);
  const manualCaptureRef = useRef<number | null>(null);

  const [image, setImage] = useState<CardImage>({ status: "preparing" });
  const [canShare, setCanShare] = useState(false);

  const firstMetMinutes = getMinutesSince(RELATIONSHIP_MILESTONES.firstMet);
  const datingMinutes = getMinutesSince(RELATIONSHIP_MILESTONES.officiallyDating);

  const { song, summary, topDates, name, year } = CONTENT;
  const fileName = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${year}-wrapped-9x16.png`;

  const runCapture = useCallback(
    async (captureId: number, isCancelled: () => boolean) => {
      setImage({ status: "preparing" });
      try {
        const el = cardRef.current;
        if (!el || isCancelled() || captureId !== captureIdRef.current) return;
        const blob = await renderCardTo9x16Png(el, `${name}'s Wrapped ♥`);
        if (!isCancelled() && captureId === captureIdRef.current) {
          setImage(blob ? { status: "ready", blob } : { status: "failed" });
        }
      } catch {
        if (!isCancelled() && captureId === captureIdRef.current) {
          setImage({ status: "failed" });
        }
      }
    },
    [name],
  );

  useEffect(() => {
    if (manualCaptureRef.current !== null) {
      const activeId = manualCaptureRef.current;
      manualCaptureRef.current = null;
      if (activeId === captureIdRef.current) {
        return;
      }
    }

    const captureId = ++captureIdRef.current;
    let cancelled = false;
    setImage({ status: "preparing" });

    const timer = window.setTimeout(() => {
      void runCapture(captureId, () => cancelled);
    }, 1050);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    runCapture,
    name,
    year,
    song.title,
    song.artist,
    song.cover,
    summary.loveNote,
    topDates,
    firstMetMinutes,
    datingMinutes,
  ]);

  useEffect(() => {
    let cancelled = false;
    if (image.status !== "ready") {
      setCanShare(false);
      return;
    }
    void canShareFile(image.blob, fileName).then((ok) => {
      if (!cancelled) setCanShare(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [image, fileName]);

  const handleRetry = useCallback(() => {
    const captureId = ++captureIdRef.current;
    manualCaptureRef.current = captureId;
    void runCapture(captureId, () => captureId !== captureIdRef.current);
  }, [runCapture]);

  return (
    <div className="relative isolate flex h-full flex-col justify-center gap-2.5 overflow-visible px-5">
      {/* Full-bleed decorative layer (bleeds behind header & footer) */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-16 -top-[4.75rem] inset-x-0 z-0 overflow-hidden"
      >
        {/* Top-right flower */}
        <motion.div
          className="absolute -right-14 -top-12 size-48"
          animate={{ rotate: [12, 26, 12], x: [0, -10, 0], y: [0, 10, 0] }}
          transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
        >
          <BlurFlower petalColor="#ec4899" centerColor="#60a5fa" className="size-full opacity-55" />
        </motion.div>

        {/* Bottom-left flower */}
        <motion.div
          className="absolute -bottom-8 -left-10 size-44"
          animate={{ rotate: [-12, -26, -12], x: [0, 10, 0], y: [0, -8, 0] }}
          transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
        >
          <BlurFlower petalColor="#3b82f6" centerColor="#f472b6" className="size-full opacity-60" />
        </motion.div>
      </div>

      <motion.div
        className="relative z-10 mx-auto w-full max-w-[304px] shrink-0"
        initial={{ opacity: 0, y: 36, rotate: 2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.65, ease: EASE }}
      >
        <div
          ref={cardRef}
          data-testid="summary-card"
          className="overflow-hidden rounded-3xl bg-ink p-3.5 text-cream shadow-[0_24px_48px_-16px_rgba(15,29,58,0.65)] ring-1 ring-inset ring-white/10"
        >
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-widest">
            <span className="text-baby-blue">{year} Wrapped</span>
            <span className="text-soft-pink">{name} Edition</span>
          </div>

          <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
            <div className="relative h-12 w-[4.25rem] shrink-0">
              <motion.div
                aria-hidden
                className="pointer-events-none absolute right-0 top-1/2 z-0 size-11 -translate-y-1/2"
                initial={{ x: "-45%", opacity: 0 }}
                animate={{ x: "0%", opacity: 1 }}
                transition={{
                  x: { delay: 0.2, duration: 0.65, ease: EASE },
                  opacity: { delay: 0.15, duration: 0.35, ease: "easeOut" },
                }}
              >
                <CollectorVinylDisc
                  cover={song.cover}
                  spindleClassName="size-1.5 ring-1 ring-cream/50"
                  spinning
                />
              </motion.div>

              <div className="relative z-10 size-12 overflow-hidden rounded-[3px] shadow-[0_12px_24px_-8px_rgba(0,0,0,0.65),3px_0_10px_rgba(0,0,0,0.4)] ring-1 ring-inset ring-white/20">
                <img src={song.cover} alt="" className="size-full object-cover" />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-ink/20 via-transparent to-cream/25"
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-r from-black/35 to-transparent"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-1 left-1 rounded bg-ink/65 px-1 py-0.5 text-[6px] font-bold uppercase tracking-[0.14em] text-cream/85"
                >
                  LP · 26
                </span>
              </div>
            </div>

            <div className="min-w-0">
              <p className="text-[0.55rem] font-extrabold uppercase tracking-widest text-cream/60">
                Top song
              </p>
              <p className="font-display text-xs font-extrabold leading-[1.18] text-cream">
                {song.title}
              </p>
              <p className="mt-0.5 text-[10.5px] font-semibold text-cream/70">{song.artist}</p>
            </div>
          </div>

          <div className="mt-2.5">
            <p className="text-[0.55rem] font-extrabold uppercase tracking-widest text-cream/60">
              Top date
            </p>
            <p className="mt-0.5 text-xs font-extrabold leading-snug text-cream">{topDates[0]}</p>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.06] p-2 text-left">
              <p className="min-h-[22px] text-[8px] font-bold uppercase leading-tight tracking-wider text-cream/65">
                {RELATIONSHIP_MILESTONES.officiallyDating.label}
              </p>
              <div className="mt-1 flex min-w-0 items-baseline gap-1">
                <p className="min-w-0 font-sans text-xs font-black leading-none tracking-tight text-soft-pink tabular-nums">
                  {datingMinutes.toLocaleString()}
                </p>
                <span className="shrink-0 whitespace-nowrap text-[8px] font-extrabold uppercase tracking-wider text-cream/60">
                  minutes
                </span>
              </div>
            </div>

            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.06] p-2 text-left">
              <p className="min-h-[22px] text-[8px] font-bold uppercase leading-tight tracking-wider text-cream/65">
                {RELATIONSHIP_MILESTONES.firstMet.label}
              </p>
              <div className="mt-1 flex min-w-0 items-baseline gap-1">
                <p className="min-w-0 font-sans text-xs font-black leading-none tracking-tight text-baby-blue tabular-nums">
                  {firstMetMinutes.toLocaleString()}
                </p>
                <span className="shrink-0 whitespace-nowrap text-[8px] font-extrabold uppercase tracking-wider text-cream/60">
                  minutes
                </span>
              </div>
            </div>
          </div>

          <div className="mt-2.5 rounded-2xl bg-soft-pink p-3 text-ink">
            <p className="whitespace-pre-line text-[0.75rem] font-bold leading-snug">
              {summary.loveNote}
            </p>
            <p className="mt-1.5 text-[10.5px] font-extrabold text-ink/80">{summary.signature}</p>
          </div>
        </div>
      </motion.div>

      <FadeUp delay={0.45} className="relative z-10 mx-auto w-full max-w-[304px] shrink-0">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            {image.status === "failed" ? (
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-extrabold whitespace-nowrap text-cream transition-transform hover:scale-105 active:scale-95"
              >
                <RotateCcw className="size-3.5 shrink-0" />
                Retry
              </button>
            ) : (
              <button
                type="button"
                disabled={image.status !== "ready"}
                onClick={() => {
                  if (image.status === "ready") void deliverFile(image.blob, fileName);
                }}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-extrabold whitespace-nowrap text-cream transition-transform enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-60"
              >
                <Download className="size-3.5 shrink-0" />
                {image.status === "preparing" ? "Preparing…" : "Download"}
              </button>
            )}

            {canShare && (
              <button
                type="button"
                disabled={image.status !== "ready"}
                onClick={() => {
                  if (image.status === "ready") void shareFile(image.blob, fileName);
                }}
                aria-label="Share card"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-cream/90 px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-transform enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-60"
              >
                <Share2 className="size-3.5 shrink-0" />
                Share
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={replay}
            className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-cream/40 px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-transform hover:scale-105 active:scale-95"
          >
            <RotateCcw className="size-3.5 shrink-0" />
            Replay Wrapped
          </button>
        </div>
      </FadeUp>
    </div>
  );
}

/* ---- slide order + the color theme each one uses (themes: src/styles.css) ---- */
export const SLIDES: { id: string; theme: string; Component: (props: SlideProps) => ReactNode }[] =
  [
    { id: "intro", theme: "theme-midnight", Component: IntroSlide },
    { id: "minutes", theme: "theme-deep-blue", Component: MinutesSlide },
    { id: "dates", theme: "theme-rose", Component: TopDatesSlide },
    { id: "song", theme: "theme-sky", Component: SongSlide },
    { id: "memories", theme: "theme-baby-blue", Component: MemoriesSlide },
    { id: "aura", theme: "theme-aura", Component: AuraSlide },
    { id: "summary", theme: "theme-pink", Component: SummarySlide },
  ];