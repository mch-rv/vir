import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Download, Heart, Pause, Play, RotateCcw, SkipBack, SkipForward, Share2 } from "lucide-react";
import { CONTENT, RELATIONSHIP_MILESTONES, getMinutesSince } from "@/lib/wrapped-content";
import { canShareFile, deliverFile, shareFile } from "@/lib/download";
import { DualMinutesCounter } from "./DualMinutesCounter";
import { AudioReminderModal } from "./audio-prompt-modal";
import type { MusicTrack } from "./use-music";

/* All text, dates, the song and the photos come from src/lib/wrapped-content.ts */

  export type SlideProps = {
    next: () => void;
    replay: () => void;
    musicOn: boolean;
    setMusic: (on: boolean) => void;
    musicTrack?: MusicTrack;
    onAudioModalDismiss?: () => void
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
            initial={{ y: "115%", rotate: 8 }}
            animate={{ y: 0, rotate: 0 }}
            transition={{ delay: delay + i * 0.07, duration: 1, ease: EASE }}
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

/* ============================ SLIDE 1 — INTRO ============================ */
function IntroSlide({ next, setMusic, onAudioModalDismiss }: SlideProps) {
  const [showAudioReminder, setShowAudioReminder] = useState(true);
  return (
    <div className="relative flex h-full flex-col justify-end px-6 pb-6">
      {/* Background shapes keep animating softly behind the modal */}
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

      {/* Wait until the modal is dismissed before mounting the text & CTA animations */}
      {!showAudioReminder && (
        <div className="relative">
          <h1 className="font-display text-[clamp(2.1rem,10.5vw,3.1rem)] font-extrabold leading-[0.98] tracking-tight">
            <Kinetic text={`Your ${CONTENT.year} Wrapped:`} />
            <br />
            <Kinetic text={`${CONTENT.name} Edition`} delay={0.3} className="text-slide-accent" />
          </h1>

          <FadeUp delay={0.9} className="mt-5 max-w-xs text-lg font-semibold leading-snug">
            {CONTENT.intro.question}
          </FadeUp>

          <FadeUp delay={1.15} className="mt-7">
            <button
              type="button"
              onClick={() => {
                setMusic(true);
                next();
              }}
              className="inline-flex h-14 items-center gap-2 rounded-full bg-slide-pop px-9 font-display text-lg font-extrabold text-ink transition-transform hover:scale-105 active:scale-95"
            >
              {CONTENT.intro.button}
              <Heart className="size-5 fill-current" />
            </button>
          </FadeUp>
        </div>
      )}

      <AudioReminderModal
        open={showAudioReminder}
        onDismiss={() => {
          setShowAudioReminder(false);
          onAudioModalDismiss?.();
        }}
      />
    </div>
  );
}

/* ====================== SLIDE 2 — MINUTES TOGETHER ======================= */
function MinutesSlide() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <h2 className="font-display text-2xl font-extrabold tracking-tight">
        Time Together
      </h2>
      <h3 className="font-display text-xl font-extrabold tracking-tight">
        Last Forever
      </h3>
      <DualMinutesCounter />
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

function TopDatesSlide() {
  return (
    <div className="flex h-full flex-col justify-center px-5 pb-16">
      <Eyebrow>Top dates</Eyebrow>
      <h2 className="mb-4 font-display text-[clamp(1.6rem,7.5vw,2.2rem)] font-extrabold leading-[1.02]">
        <Kinetic text="Your top genres of us" />
      </h2>
      <ol className="space-y-2">
        {CONTENT.topDates.map((date, i) => (
          <motion.li
            key={date}
            className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-2"
            initial={{ opacity: 0, x: -40 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 + i * 0.12, duration: 0.5, ease: EASE }}
          >
            <span className="text-center font-display text-3xl font-extrabold leading-none tabular-nums">
              {i + 1}
            </span>
            <motion.span
              className={`block w-full rounded-2xl px-3.5 py-2 font-bold leading-tight shadow-sm will-change-transform ${
                i === 0 ? "text-sm sm:text-base" : "text-xs sm:text-sm"
              } ${PILL_COLORS[i % PILL_COLORS.length] ?? ""}`}
              animate={{
                y: [0, -4, 0],
                rotate: i % 2 === 0 ? [-1, -0.3, -1] : [1, 0.3, 1],
              }}
              transition={{
                duration: 3.8 + i * 0.4,
                delay: 0.9 + i * 0.25,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              {date}
            </motion.span>
          </motion.li>
        ))}
      </ol>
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

function SongSlide({ musicOn, setMusic, musicTrack, next }: SlideProps) {
  const { song } = CONTENT;
  const fallbackDuration = parseDurationToSeconds(song.length);
  const durationSec =
    musicTrack?.durationSec && musicTrack.durationSec > 0
      ? musicTrack.durationSec
      : fallbackDuration;
  const elapsedSec = Math.min(durationSec, Math.max(0, musicTrack?.currentTimeSec ?? 0));
  const progress = durationSec > 0 ? elapsedSec / durationSec : 0;

  return (
    <div className="flex h-full flex-col justify-center px-6">
      <Eyebrow>Top song</Eyebrow>
      <motion.div
        className="rounded-3xl bg-slide-fg/10 p-5"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.55, ease: EASE }}
      >
        {/* cover + sliding/spinning vinyl */}
        <div className="relative mx-auto aspect-[16/10] w-full max-w-56">
          {/* Vinyl slides out from behind the locked sleeve */}
          <motion.div
            aria-hidden
            className="absolute right-1 top-1/2 z-0 aspect-square h-[92%] -translate-y-1/2"
            initial={{ x: "-48%", opacity: 0 }}
            animate={{
              x: musicOn ? "10%" : "0%",
              opacity: 1,
            }}
            transition={{
              x: { delay: 0.35, duration: 0.85, ease: EASE },
              opacity: { delay: 0.25, duration: 0.45, ease: EASE },
            }}
          >
            <div
              className="vinyl-grooves vinyl-spin relative size-full rounded-full shadow-lg"
              style={{
                animationPlayState: musicOn ? "running" : "paused",
              }}
            >
              <img
                src={song.cover}
                alt=""
                className="absolute left-1/2 top-1/2 size-[36%] -translate-x-1/2 -translate-y-1/2 rounded-full object-cover ring-1 ring-ink/30"
              />
              <span className="absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" />
            </div>
          </motion.div>

          {/* Album sleeve pinned with exact box dimensions */}
          <div className="group/sleeve absolute left-0 top-0 z-10 aspect-square h-full overflow-hidden rounded-[3px] shadow-[0_18px_32px_-10px_rgba(0,0,0,0.65),4px_0_12px_rgba(0,0,0,0.4)] ring-1 ring-inset ring-white/20">
            <img
              src={song.cover}
              alt={`Cover art for ${song.title}`}
              className="size-full object-cover"
            />
            {/* Laminated sheen */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-ink/20 via-transparent to-cream/25"
            />
            {/* Cardboard spine crease on the left */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-r from-black/35 to-transparent"
            />
            {/* Tiny sleeve stamp in the bottom-left corner */}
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
          {/* equalizer */}
          <div aria-hidden className="flex h-7 shrink-0 items-end gap-1">
            {[0, 1, 2, 3].map((i) => (
              <motion.span
                key={i}
                className="w-1.5 origin-bottom rounded-full bg-slide-accent"
                style={{ height: "100%" }}
                animate={musicOn ? { scaleY: [0.3, 1, 0.5, 0.9, 0.3] } : { scaleY: 0.25 }}
                transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.17, ease: "easeInOut" }}
              />
            ))}
          </div>
        </div>

        {/* play bar */}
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
            onClick={() => {
              setMusic(false);
              window.setTimeout(() => setMusic(true), 60);
            }}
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
      </motion.div>
      <p className="mt-5 font-display text-[clamp(1.2rem,5.6vw,1.6rem)] font-extrabold leading-tight">
        <Kinetic text={CONTENT.song.caption} delay={0.55} />
      </p>
    </div>
  );
}

/* ======================= SLIDE 5 — PHOTO & VIDEO MEMORIES ======================== */
const STACK_ROTATION = [-3, 5, -7, 8];

function isVideoMemory(src: string, type?: string): boolean {
  if (type === "video") return true;
  return /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(src);
}

function MemoriesSlide() {
  const { memories } = CONTENT;
  const [order, setOrder] = useState(() => memories.map((_, i) => i));
  const top = order[0] ?? 0;
  const cycle = () => setOrder((o) => (o.length > 1 ? [...o.slice(1), ...o.slice(0, 1)] : o));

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
        className="relative mx-auto mt-6 block aspect-[4/5] w-[min(70vw,17.5rem,34dvh)]"
      >
        {memories.map((m, i) => {
          const pos = order.indexOf(i);
          const isTop = pos === 0;
          const isVideo = isVideoMemory(m.src, (m as { type?: string }).type);

          return (
            <motion.figure
              key={m.src}
              className="absolute inset-0 flex flex-col rounded-md bg-cream p-3 pb-2 text-left text-ink shadow-2xl"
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
                <video
                  src={m.src}
                  aria-label={m.caption}
                  autoPlay={isTop}
                  muted
                  loop
                  playsInline
                  preload={isTop ? "auto" : "metadata"}
                  className="min-h-0 w-full flex-1 rounded-sm object-cover"
                  ref={(el) => {
                    if (!el) return;
                    if (isTop) {
                      void el.play().catch(() => {});
                    } else {
                      el.pause();
                      el.currentTime = 0;
                    }
                  }}
                />
              ) : (
                <img
                  src={m.src}
                  alt={m.caption}
                  loading={i === 0 ? "eager" : "lazy"}
                  draggable={false}
                  className="min-h-0 w-full flex-1 rounded-sm object-cover"
                />
              )}
              <figcaption className="pt-2">
                <span className="block text-[0.65rem] font-extrabold uppercase tracking-widest text-deep-blue">
                  {m.date}
                </span>
                <span className="block text-sm font-bold leading-snug">{m.caption}</span>
              </figcaption>
            </motion.figure>
          );
        })}
      </button>

      <div className="mt-6 flex items-center justify-center gap-2">
        {memories.map((m, i) => (
          <span
            key={m.src}
            className={`h-2 rounded-full transition-all duration-300 ${i === top ? "w-6 bg-slide-fg" : "w-2 bg-slide-fg/30"}`}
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
    <div className="flex h-full flex-col justify-center px-6">
      <div aria-hidden className="relative mx-auto mb-8 size-[min(44vw,11rem,20dvh)]">
        <motion.div
          className="aura-orb absolute -inset-8 rounded-full blur-3xl"
          animate={{ rotate: 360, scale: [1, 1.15, 1] }}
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
      <h2 className="font-display text-[clamp(1.7rem,8vw,2.5rem)] font-extrabold leading-[1.05]">
        <Kinetic text={aura.lead} />
        <br />
        <Kinetic text={aura.value} delay={0.3} className="text-slide-accent" />
      </h2>
      <ul className="mt-5 space-y-2.5">
        {aura.traits.map((t, i) => (
          <li key={t.label}>
            <div className="flex items-baseline justify-between font-display font-extrabold">
              <span className="text-lg">{t.label}</span>
              <span className="text-2xl text-slide-pop">{t.percent}%</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slide-fg/15">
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
type CardImage = { status: "preparing" } | { status: "ready"; blob: Blob } | { status: "failed" };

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

  // 9:16 soft pink -> soft blue background only
  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, "#f5c2dc");
  grad.addColorStop(0.55, "#e8d5f5");
  grad.addColorStop(1, "#c7defa");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);
  drawBlurFlower(ctx, 970, 210, 170, "rgba(236, 72, 153, 0.55)", "rgba(96, 165, 250, 0.7)");
  drawBlurFlower(ctx, 190, 1620, 185, "rgba(59, 130, 246, 0.58)", "rgba(244, 114, 182, 0.72)");

  // Measure card placement first so the title shares exact x & scale
  const maxW = 1080 - 160;
  const maxH = 1920 - 420;
  const scale = Math.min(maxW / captured.width, maxH / captured.height);
  const drawW = captured.width * scale;
  const drawH = captured.height * scale;
  const dx = (1080 - drawW) / 2;
  const titleAreaHeight = Math.max(96, Math.round(scale * 56));
  const dy = 110 + titleAreaHeight + (maxH - drawH) / 2;

  // Match the on-screen header font family, weight, left edge, and relative size
  const headerEl = document.querySelector<HTMLElement>("[data-testid='wrapped-header']");
  const headerStyle = headerEl ? getComputedStyle(headerEl) : getComputedStyle(cardEl);
  const displayFont =
    getComputedStyle(document.body).getPropertyValue("--font-display").trim() ||
    headerStyle.fontFamily;
  const titlePx = Math.round(parseFloat(headerStyle.fontSize || "20") * scale * 2);

  ctx.fillStyle = "#0f1d3a";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `${headerStyle.fontWeight || "800"} ${titlePx}px ${displayFont}, system-ui, sans-serif`;
  ctx.fillText(titleText, dx, 110 + titleAreaHeight / 2);

  ctx.drawImage(captured, dx, dy, drawW, drawH);

  return new Promise<Blob | null>((resolve) => out.toBlob(resolve, "image/png"));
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

function SummarySlide({ replay }: SlideProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<CardImage>({ status: "preparing" });
  const firstMetMinutes = getMinutesSince(RELATIONSHIP_MILESTONES.firstMet);
  const datingMinutes = getMinutesSince(RELATIONSHIP_MILESTONES.officiallyDating);

  const { song, summary, topDates, name, year } = CONTENT;
  const fileName = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${year}-wrapped-9x16.png`;
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const el = cardRef.current;
        if (!el) return;
        const blob = await renderCardTo9x16Png(el, `${name}'s Wrapped ♥`);
        if (!cancelled) setImage(blob ? { status: "ready", blob } : { status: "failed" });
      } catch {
        if (!cancelled) setImage({ status: "failed" });
      }
    }, 900);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [song.title, song.artist, summary.loveNote, topDates, firstMetMinutes, datingMinutes]);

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

  return (
    <div className="relative isolate flex h-full flex-col justify-center gap-4 overflow-hidden px-5">
      {/* Top-right sharp flower behind the card */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -right-14 -top-12 z-[1] size-48"
        animate={{ rotate: [12, 26, 12], x: [0, -10, 0], y: [0, 10, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
      >
        <BlurFlower
          petalColor="#ec4899"
          centerColor="#60a5fa"
          className="size-full opacity-55"
        />
      </motion.div>

      {/* Bottom-left sharp flower behind the Download Card button */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -bottom-8 -left-10 z-[1] size-44"
        animate={{ rotate: [-12, -26, -12], x: [0, 10, 0], y: [0, -8, 0] }}
        transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
      >
        <BlurFlower
          petalColor="#3b82f6"
          centerColor="#f472b6"
          className="size-full opacity-60"
        />
      </motion.div>
      
      <motion.div
    className="relative z-10 mx-auto w-full max-w-[320px]"
    initial={{ opacity: 0, y: 40, rotate: 3 }}
    animate={{ opacity: 1, y: 0, rotate: 0 }}
    transition={{ duration: 0.7, ease: EASE }}
  >
    <div ref={cardRef} data-testid="summary-card" className="rounded-3xl bg-ink p-3.5 text-cream">
      {/* Header row */}
      <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-widest">
        <span className="text-baby-blue">{year} Wrapped</span>
        <span className="text-soft-pink">{name} Edition</span>
      </div>

     <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        {/* Sleeve + sliding vinyl (matches Slide 4 styling & stays slid out for export) */}
        <div className="relative h-14 w-20 shrink-0">
          {/* Vinyl disc */}
          <motion.div
            aria-hidden
            className="pointer-events-none absolute right-0 top-1/2 z-0 size-13 -translate-y-1/2"
            initial={{ x: "-45%", opacity: 0, rotate: 0 }}
            animate={{ x: "0%", opacity: 1, rotate: 360 }}
            transition={{
              x: { delay: 0.25, duration: 0.65, ease: EASE },
              opacity: { delay: 0.2, duration: 0.35, ease: "easeOut" },
              rotate: { delay: 0.35, duration: 7, repeat: Infinity, ease: "linear" },
            }}
          >
            <div
              className="relative size-full overflow-hidden rounded-full shadow-md ring-1 ring-cream/25"
              style={{
                background: "linear-gradient(180deg, #93c5fd 0%, #93c5fd 50%, #111827 50%, #111827 100%)",
              }}
            >
              <div className="absolute inset-[18%] rounded-full border border-soft-pink/70" />
              <div className="absolute inset-[34%] flex items-center justify-center rounded-full bg-cream">
                <div className="size-2 rounded-full bg-ink" />
              </div>
            </div>
          </motion.div>

          {/* Album sleeve matching Slide 4 */}
          <div className="relative z-10 size-14 overflow-hidden rounded-[3px] shadow-[0_12px_24px_-8px_rgba(0,0,0,0.65),3px_0_10px_rgba(0,0,0,0.4)] ring-1 ring-inset ring-white/20">
            <img
              src={song.cover}
              alt=""
              className="size-full object-cover"
            />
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
          <p className="font-display text-[13px] font-extrabold leading-snug text-cream">
            {song.title}
          </p>
          <p className="text-[11px] font-semibold text-cream/70">{song.artist}</p>
        </div>
      </div>

      {/* Top date */}
      <div className="mt-2">
        <p className="text-[0.55rem] font-extrabold uppercase tracking-widest text-cream/60">
          Top date
        </p>
        <p className="text-sm font-extrabold leading-tight">{topDates[0]}</p>
      </div>

      {/* Milestones */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="flex h-full flex-col justify-between rounded-2xl border border-pink-300/30 bg-pink-300/10 p-2.5 text-left">
          <p className="min-h-[24px] text-[8.5px] font-bold uppercase leading-tight tracking-wider text-pink-200/80">
            {RELATIONSHIP_MILESTONES.officiallyDating.label}
          </p>
          <div className="mt-1.5">
            <p className="font-sans text-sm font-black leading-none tracking-tight text-pink-200 tabular-nums">
              {datingMinutes.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[8.5px] font-extrabold uppercase tracking-wider text-cream/70">
              minutes
            </p>
          </div>
        </div>

        <div className="flex h-full flex-col justify-between rounded-2xl border border-sky-300/30 bg-sky-300/10 p-2.5 text-left">
          <p className="min-h-[24px] text-[8.5px] font-bold uppercase leading-tight tracking-wider text-sky-200/80">
            {RELATIONSHIP_MILESTONES.firstMet.label}
          </p>
          <div className="mt-1.5">
            <p className="font-sans text-sm font-black leading-none tracking-tight text-sky-200 tabular-nums">
              {firstMetMinutes.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[8.5px] font-extrabold uppercase tracking-wider text-cream/70">
              minutes
            </p>
          </div>
        </div>
      </div>

      {/* Love note */}
      <div className="mt-2 rounded-2xl bg-soft-pink p-3 text-ink">
        <p className="whitespace-pre-line text-[0.8rem] font-bold leading-snug">
          {summary.loveNote}
        </p>
        <p className="mt-1.5 text-[11px] font-extrabold">{summary.signature}</p>
      </div>
    </div>
  </motion.div>

<FadeUp delay={0.5} className="relative z-10 mx-auto w-full max-w-[320px]">
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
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

        {canShare && (
          <button
            type="button"
            disabled={image.status !== "ready"}
            onClick={() => {
              if (image.status === "ready") void shareFile(image.blob, fileName);
            }}
            aria-label="Share card"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-cream/80 px-3.5 text-xs font-extrabold whitespace-nowrap text-ink transition-transform enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-60"
          >
            <Share2 className="size-3.5 shrink-0" />
            Share
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={replay}
        className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full border-2 border-ink px-3 text-xs font-extrabold whitespace-nowrap text-ink transition-transform hover:scale-105 active:scale-95"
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
