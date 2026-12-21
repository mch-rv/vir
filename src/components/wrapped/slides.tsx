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
    <FadeUp className="mb-4 inline-flex w-fit items-center gap-2 rounded-full bg-slide-accent px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-slide-on-accent">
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
    if (audioModalOpen || !fontReady || ctaReady) return;

    const totalWait = INTRO_LOCK_MS + CTA_STAGGER_MS;
    const stepMs = Math.max(900, Math.floor(totalWait / PREPARING_CAPTIONS.length));

    const id = window.setInterval(() => {
      setCaptionIndex((i) => Math.min(i + 1, PREPARING_CAPTIONS.length - 1));
    }, stepMs);

    return () => window.clearInterval(id);
  }, [audioModalOpen, fontReady, ctaReady]);

  return (
    <div className="relative flex h-full flex-col justify-end px-6 pb-6">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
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
        <div className="relative">
          <h1 className="font-display text-[clamp(2.1rem,10.5vw,3.1rem)] font-extrabold leading-[0.98] tracking-tight">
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
                      key={PREPARING_CAPTIONS[captionIndex]}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                    >
                      {PREPARING_CAPTIONS[captionIndex]}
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
        onDismiss={() => {
          setMusic(true);
          onAudioModalDismiss?.(true);
        }}
      />
    </div>
  );
}

/* ====================== SLIDE 2 — MINUTES TOGETHER ======================= */
function MinutesSlide() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-2">
      <div className="mb-4 text-center">
        <h2 className="whitespace-nowrap font-display text-[clamp(1.45rem,6.4vw,1.9rem)] font-extrabold leading-tight tracking-tight text-slide-fg">
          Time Together
        </h2>
        <p className="mt-1 font-display text-sm font-bold tracking-wide text-slide-fg/70">
          Last Forever
        </p>
      </div>

      <div className="w-full max-w-[360px]">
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
    <div className="flex h-full flex-col justify-center px-5 pb-6">
      <Eyebrow>Top dates</Eyebrow>
      <h2 className="mb-4 font-display text-[clamp(1.6rem,7.5vw,2.2rem)] font-extrabold leading-[1.02]">
        <Kinetic text="Your top genres of us" />
      </h2>

      <ol className="space-y-2.5">
        {CONTENT.topDates.map((date, i) => {
          const isTop = i === 0;
          const isTail = i >= 3;
          const emoji = PILL_EMOJIS[i % PILL_EMOJIS.length];

          return (
            <li
              key={date}
              className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-2.5"
            >
              <motion.span
                className={`text-center font-display font-extrabold leading-none tabular-nums ${
                  isTop ? "text-4xl" : "text-3xl"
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
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-2.5 font-bold leading-snug shadow-sm will-change-transform ${
                    isTop ? "text-sm sm:text-base" : "text-xs sm:text-sm"
                  } ${PILL_COLORS[i % PILL_COLORS.length] ?? ""}`}
                  animate={{
                    y: [0, -4, 0],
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
                    <span aria-hidden className="shrink-0 text-base leading-none">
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
        className="mt-5 text-center text-xs font-semibold text-slide-fg/60"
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
  return 248; // 4:08 fallback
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
      {/* Subtle groove texture (export-friendly) */}
      <div
        aria-hidden
        className="absolute inset-[6%] rounded-full"
        style={{
          background:
            "repeating-radial-gradient(circle, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 4px)",
        }}
      />
      {/* Baby-blue accent track ring */}
      <div
        aria-hidden
        className="absolute inset-[13%] rounded-full border border-baby-blue/45"
      />
      {/* Center label with cover art */}
      <div className="absolute inset-[32%] overflow-hidden rounded-full ring-2 ring-cream/80">
        <CachedPhoto src={cover} alt="" className="size-full object-cover" />
      </div>
      {/* Spindle hole */}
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
    <div className="flex h-full flex-col justify-center px-6">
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

            <div className="sleeve-shake-2s w-full max-w-[230px]">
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
            initial={{ opacity: 0, scale: 1.06, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.42, ease: EASE }}
          >
            <div className="rounded-3xl bg-slide-fg/10 p-5">
              <div className="relative mx-auto aspect-[16/10] w-full max-w-56">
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

              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
                <div className="min-w-0">
                  <p className="font-display text-xl font-extrabold leading-tight">{song.title}</p>
                  <p className="font-semibold text-slide-fg/70">{song.artist}</p>
                </div>
                <div aria-hidden className="flex h-7 shrink-0 items-end gap-1">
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
                className="mt-4 h-1.5 overflow-hidden rounded-full bg-slide-fg/20"
              >
                <div
                  className="h-full origin-left rounded-full bg-slide-accent transition-[width] duration-75 ease-linear"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-xs font-semibold tabular-nums text-slide-fg/60">
                <span>{formatSeconds(elapsedSec)}</span>
                <span>{formatSeconds(durationSec)}</span>
              </div>

              <div className="mt-2 flex items-center justify-center gap-7">
                <button
                  type="button"
                  aria-label="Restart song"
                  onClick={handleRestart}
                  className="grid size-9 place-items-center rounded-full text-slide-fg/65 transition-colors hover:text-slide-fg"
                >
                  <SkipBack className="size-5 fill-current" />
                </button>
                <button
                  type="button"
                  aria-label={musicOn ? "Pause music" : "Play music"}
                  onClick={() => setMusic(!musicOn)}
                  className="grid size-12 place-items-center rounded-full bg-slide-fg text-slide-bg transition-transform hover:scale-105 active:scale-95"
                >
                  {musicOn ? (
                    <Pause className="size-6 fill-current" />
                  ) : (
                    <Play className="size-6 translate-x-0.5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Next slide"
                  onClick={next}
                  className="grid size-9 place-items-center rounded-full text-slide-fg/65 transition-colors hover:text-slide-fg"
                >
                  <SkipForward className="size-5 fill-current" />
                </button>
              </div>
            </div>

            <p className="mt-5 font-display text-[clamp(1.2rem,5.6vw,1.6rem)] font-extrabold leading-tight">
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
    <div className="flex h-full flex-col justify-center px-6">
      <Eyebrow>Your top moments</Eyebrow>
      <h2 className="font-display text-[clamp(2rem,10vw,3rem)] font-extrabold leading-none">
        <Kinetic text="Moments on repeat" />
      </h2>

      <button
        type="button"
        onClick={cycle}
        aria-label="Show next memory"
        className="relative mx-auto mt-6 block aspect-[4/5] w-[min(70vw,17.5rem,34dvh)] cursor-pointer rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slide-accent"
      >
        {memories.map((m, i) => {
          const pos = order.indexOf(i);
          const isTop = pos === 0;
          const isVideo = isVideoMemory(m.src, m.type);

          return (
            <motion.figure
              key={m.src}
              className="absolute inset-0 flex flex-col rounded-md bg-cream p-3 pb-2 text-left text-ink shadow-2xl ring-1 ring-ink/10"
              initial={{ opacity: 0, y: 80, rotate: 0 }}
              animate={{
                opacity: 1,
                y: pos * -8,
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

              <figcaption className="pt-2">
                <span className="block text-[0.65rem] font-extrabold uppercase tracking-widest text-deep-blue">
                  {m.date}
                </span>
                <span className="line-clamp-2 break-words text-sm font-bold leading-snug">
                  {m.caption}
                </span>
              </figcaption>
            </motion.figure>
          );
        })}
      </button>

      <div className="mt-6 flex items-center justify-center gap-2">
        {memories.map((m, i) => (
          <span
            key={m.src}
            className={`h-2 rounded-full transition-all duration-300 ${
              i === top ? "w-6 bg-slide-fg" : "w-2 bg-slide-fg/30"
            }`}
          />
        ))}
      </div>
      <p className="mt-3 text-center text-sm font-bold text-slide-fg/70">
        Tap the card for the next one
      </p>
    </div>
  );
}

/* ============================ SLIDE 6 — AURA ============================= */
function AuraSlide() {
  const { aura } = CONTENT;
  return (
    <div className="flex min-h-full flex-col justify-center px-6 py-2">
      <div aria-hidden className="relative mx-auto mb-5 size-[min(36vw,8.5rem,16dvh)]">
        <motion.div
          className="aura-orb absolute -inset-6 rounded-full opacity-75 blur-3xl"
          animate={{ rotate: 360, scale: [1, 1.12, 1] }}
          transition={{
            rotate: { duration: 16, repeat: Infinity, ease: "linear" },
            scale: { duration: 5, repeat: Infinity, ease: "easeInOut" },
          }}
        />
        <motion.div
          className="aura-orb absolute inset-0 rounded-full blur-md"
          animate={{ rotate: -360 }}
          transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
        />
      </div>

      <Eyebrow>{aura.label}</Eyebrow>
      <h2 className="mt-1 font-display text-[clamp(1.55rem,7.2vw,2.25rem)] font-extrabold leading-[1.06] tracking-tight">
        <Kinetic text={aura.lead} />
        <br />
        <Kinetic text={aura.value} delay={0.3} className="text-slide-accent" />
      </h2>

      <ul className="mt-4 space-y-2.5">
        {aura.traits.map((t, i) => (
          <li key={t.label}>
            <div className="flex items-baseline justify-between gap-3 font-display font-extrabold">
              <span className="text-base leading-none sm:text-lg">{t.label}</span>
              <span className="text-xl leading-none text-slide-pop tabular-nums">
                {t.percent}%
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slide-fg/15">
              <motion.div
                className="h-full rounded-full bg-slide-pop"
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(t.percent, 2)}%` }}
                transition={{ delay: 0.9 + i * 0.2, duration: 1, ease: EASE }}
              />
            </div>
          </li>
        ))}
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

  // Soft shadow following all four rounded corners
  ctx.save();
  ctx.shadowColor = "rgba(15, 29, 58, 0.35)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = "#0f1d3a";
  traceRoundRect(ctx, dx, dy, drawW, drawH, cardRadiusPx);
  ctx.fill();
  ctx.restore();

  // Clipped card capture so bottom corners stay rounded
  ctx.save();
  traceRoundRect(ctx, dx, dy, drawW, drawH, cardRadiusPx);
  ctx.clip();
  ctx.drawImage(captured, dx, dy, drawW, drawH);
  ctx.restore();

  // Centered footer on the exported 9:16 canvas only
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
    <div className="relative isolate flex min-h-full flex-col justify-center gap-3.5 overflow-hidden px-5 py-2">
      {/* Top-right sharp flower behind the card */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -right-14 -top-12 z-[1] size-48"
        animate={{ rotate: [12, 26, 12], x: [0, -10, 0], y: [0, 10, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
      >
        <BlurFlower petalColor="#ec4899" centerColor="#60a5fa" className="size-full opacity-55" />
      </motion.div>

      {/* Bottom-left sharp flower behind the Download Card button */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -bottom-8 -left-10 z-[1] size-44"
        animate={{ rotate: [-12, -26, -12], x: [0, 10, 0], y: [0, -8, 0] }}
        transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
      >
        <BlurFlower petalColor="#3b82f6" centerColor="#f472b6" className="size-full opacity-60" />
      </motion.div>

      <motion.div
        className="relative z-10 mx-auto w-full max-w-[320px]"
        initial={{ opacity: 0, y: 36, rotate: 2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.65, ease: EASE }}
      >
        <div
          ref={cardRef}
          data-testid="summary-card"
          className="overflow-hidden rounded-3xl bg-ink p-4 text-cream shadow-[0_24px_48px_-16px_rgba(15,29,58,0.65)] ring-1 ring-inset ring-white/10"
        >
          {/* Header row */}
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-widest">
            <span className="text-baby-blue">{year} Wrapped</span>
            <span className="text-soft-pink">{name} Edition</span>
          </div>

          {/* Top song */}
          <div className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5">
            <div className="relative h-14 w-[4.75rem] shrink-0">
              <motion.div
                aria-hidden
                className="pointer-events-none absolute right-0 top-1/2 z-0 size-[3.25rem] -translate-y-1/2"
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

              <div className="relative z-10 size-14 overflow-hidden rounded-[3px] shadow-[0_12px_24px_-8px_rgba(0,0,0,0.65),3px_0_10px_rgba(0,0,0,0.4)] ring-1 ring-inset ring-white/20">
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
              <p className="font-display text-[13px] font-extrabold leading-[1.18] text-cream">
                {song.title}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-cream/70">{song.artist}</p>
            </div>
          </div>

          {/* Top date */}
          <div className="mt-3">
            <p className="text-[0.55rem] font-extrabold uppercase tracking-widest text-cream/60">
              Top date
            </p>
            <p className="mt-0.5 text-sm font-extrabold leading-snug text-cream">{topDates[0]}</p>
          </div>

          {/* Milestones (unified surface, distinct accent text) */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.06] p-2.5 text-left">
              <p className="min-h-[24px] text-[8.5px] font-bold uppercase leading-tight tracking-wider text-cream/65">
                {RELATIONSHIP_MILESTONES.officiallyDating.label}
              </p>
              <div className="mt-1.5 flex min-w-0 items-baseline gap-1">
                <p className="min-w-0 font-sans text-sm font-black leading-none tracking-tight text-soft-pink tabular-nums">
                  {datingMinutes.toLocaleString()}
                </p>
                <span className="shrink-0 whitespace-nowrap text-[8.5px] font-extrabold uppercase tracking-wider text-cream/60">
                  minutes
                </span>
              </div>
            </div>

            <div className="flex h-full flex-col justify-between rounded-2xl border border-white/12 bg-white/[0.06] p-2.5 text-left">
              <p className="min-h-[24px] text-[8.5px] font-bold uppercase leading-tight tracking-wider text-cream/65">
                {RELATIONSHIP_MILESTONES.firstMet.label}
              </p>
              <div className="mt-1.5 flex min-w-0 items-baseline gap-1">
                <p className="min-w-0 font-sans text-sm font-black leading-none tracking-tight text-baby-blue tabular-nums">
                  {firstMetMinutes.toLocaleString()}
                </p>
                <span className="shrink-0 whitespace-nowrap text-[8.5px] font-extrabold uppercase tracking-wider text-cream/60">
                  minutes
                </span>
              </div>
            </div>
          </div>

          {/* Love note */}
          <div className="mt-3 rounded-2xl bg-soft-pink p-3.5 text-ink">
            <p className="whitespace-pre-line text-[0.8rem] font-bold leading-snug">
              {summary.loveNote}
            </p>
            <p className="mt-2 text-[11px] font-extrabold text-ink/80">{summary.signature}</p>
          </div>
        </div>
      </motion.div>

      <FadeUp delay={0.45} className="relative z-10 mx-auto w-full max-w-[320px]">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            {image.status === "failed" ? (
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-extrabold whitespace-nowrap text-cream transition-transform hover:scale-105 active:scale-95"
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
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 text-xs font-extrabold whitespace-nowrap text-cream transition-transform enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-60"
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
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-cream/90 px-3.5 text-xs font-extrabold whitespace-nowrap text-ink transition-transform enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-60"
              >
                <Share2 className="size-3.5 shrink-0" />
                Share
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={replay}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-cream/40 px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-transform hover:scale-105 active:scale-95"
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
