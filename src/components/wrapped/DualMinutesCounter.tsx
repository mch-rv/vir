import { useEffect, useRef, useState } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { RELATIONSHIP_MILESTONES } from "@/lib/wrapped-content";

interface TimeBreakdown {
  totalMinutes: number;
  days: number;
  hours: number;
  minutes: number;
}

function getTimeElapsed(isoDate: string): TimeBreakdown {
  const start = new Date(isoDate).getTime();
  const diffMs = Math.max(0, Date.now() - start);

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  return { totalMinutes, days, hours, minutes };
}

function formatDisplayDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AnimatedMinutesValue({
  target,
  duration = 3.4,
  delay = 0.12,
  className = "",
}: {
  target: number;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const safeTarget = Number.isFinite(target) ? Math.max(0, target) : 0;

  const [display, setDisplay] = useState(prefersReduced ? safeTarget : 0);
  const [pulsed, setPulsed] = useState(false);
  const hasAnimatedRef = useRef(false);
  const prevTargetRef = useRef(safeTarget);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(safeTarget);
      prevTargetRef.current = safeTarget;
      hasAnimatedRef.current = true;
      return;
    }

    // Live minute rollover after the initial count-up finishes
    if (hasAnimatedRef.current) {
      setDisplay(safeTarget);
      if (safeTarget > prevTargetRef.current) {
        setPulsed(true);
        prevTargetRef.current = safeTarget;
        const t = window.setTimeout(() => setPulsed(false), 450);
        return () => window.clearTimeout(t);
      }
      return;
    }

    let cancelled = false;
    setDisplay(0);

    const controls = animate(0, safeTarget, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        if (!cancelled) {
          setDisplay(Math.round(latest));
        }
      },
      onComplete: () => {
        if (!cancelled) {
          hasAnimatedRef.current = true;
          prevTargetRef.current = safeTarget;
          setDisplay(safeTarget);
        }
      },
    });

    return () => {
      cancelled = true;
      controls.stop();
      // Reset for React StrictMode double-mount so the real mount still animates
      hasAnimatedRef.current = false;
    };
  }, [safeTarget, duration, delay, prefersReduced]);

  return (
    <motion.span
      animate={pulsed ? { scale: [1, 1.06, 1] } : { scale: 1 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={`inline-block tabular-nums ${className}`}
    >
      {display.toLocaleString("en-US")}
    </motion.span>
  );
}

export function DualMinutesCounter() {
  const [metTime, setMetTime] = useState(() =>
    getTimeElapsed(RELATIONSHIP_MILESTONES.firstMet.isoDate),
  );
  const [datingTime, setDatingTime] = useState(() =>
    getTimeElapsed(RELATIONSHIP_MILESTONES.officiallyDating.isoDate),
  );

  useEffect(() => {
    const sync = () => {
      setMetTime(getTimeElapsed(RELATIONSHIP_MILESTONES.firstMet.isoDate));
      setDatingTime(
        getTimeElapsed(RELATIONSHIP_MILESTONES.officiallyDating.isoDate),
      );
    };

    sync();
    const interval = window.setInterval(sync, 15000);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className="flex w-full flex-col gap-2.5">
      {/* 1. Officially Dating (Primary Focal Card) */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl border border-slide-fg/20 bg-slide-fg/10 p-4 backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase leading-tight tracking-widest text-slide-accent">
            {RELATIONSHIP_MILESTONES.officiallyDating.label}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-slide-fg/15 px-2.5 py-0.5 text-[10.5px] font-medium text-slide-fg/80">
            {formatDisplayDate(RELATIONSHIP_MILESTONES.officiallyDating.isoDate)}
          </span>
        </div>

        <div className="my-2 flex flex-nowrap items-baseline gap-2">
          <AnimatedMinutesValue
            target={datingTime.totalMinutes}
            duration={3.34}
            delay={0.14}
            className="origin-left font-sans text-[clamp(1.95rem,8.8vw,2.75rem)] font-black leading-none tracking-tighter text-slide-accent tabular-nums [text-shadow:0_2px_14px_rgba(249,168,212,0.3)]"
          />
          <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-wider text-slide-fg/75">
            minutes
          </span>
        </div>

        <p className="mt-1 text-xs tabular-nums text-slide-fg/70">
          <span className="font-semibold text-slide-fg/85">
            {datingTime.days.toLocaleString("en-US")}d · {datingTime.hours}h ·{" "}
            {datingTime.minutes}m
          </span>{" "}
          — {RELATIONSHIP_MILESTONES.officiallyDating.sublabel}
        </p>
      </motion.div>

      {/* Connector */}
      <motion.div
        initial={{ scaleY: 0, opacity: 0 }}
        animate={{ scaleY: 1, opacity: 1 }}
        transition={{ duration: 0.35, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto h-4 w-px origin-top bg-gradient-to-b from-pink-300/45 to-sky-300/45"
      />

      {/* 2. First Met (Foundation Card) */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, delay: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-3xl border border-slide-fg/15 bg-slide-fg/5 p-4 backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-bold uppercase leading-tight tracking-widest text-slide-fg/75">
            {RELATIONSHIP_MILESTONES.firstMet.label}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-slide-fg/10 px-2.5 py-0.5 text-[10.5px] font-medium text-slide-fg/70">
            {formatDisplayDate(RELATIONSHIP_MILESTONES.firstMet.isoDate)}
          </span>
        </div>

        <div className="my-2 flex flex-nowrap items-baseline gap-2">
          <AnimatedMinutesValue
            target={metTime.totalMinutes}
            duration={3.34}
            delay={0.3}
            className="origin-left font-sans text-[clamp(1.75rem,8vw,2.45rem)] font-black leading-none tracking-tighter text-sky-200 tabular-nums [text-shadow:0_2px_14px_rgba(147,197,253,0.28)]"
          />
          <span className="shrink-0 text-[11px] font-extrabold uppercase tracking-wider text-slide-fg/75">
            minutes
          </span>
        </div>

        <p className="mt-1 text-xs tabular-nums text-slide-fg/65">
          <span className="font-semibold text-slide-fg/80">
            {metTime.days.toLocaleString("en-US")}d · {metTime.hours}h ·{" "}
            {metTime.minutes}m
          </span>{" "}
          — {RELATIONSHIP_MILESTONES.firstMet.sublabel}
        </p>
      </motion.div>

      {/* Floating Note */}
      <motion.div
        initial={{ opacity: 0, y: 10, rotate: -1.5 }}
        animate={{
          opacity: 1,
          y: [0, -4, 0, -2, 0],
          x: [0, 2.5, 0, -2, 0],
          rotate: [-1.2, 1.2, -0.8, 0.9, -1.2],
        }}
        transition={{
          opacity: { duration: 0.7, delay: 0.35, ease: [0.22, 1, 0.36, 1] },
          y: {
            duration: 6.5,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          },
          x: {
            duration: 8.5,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          },
          rotate: {
            duration: 7.5,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          },
        }}
        className="pointer-events-none relative z-10 mx-auto mt-1 w-full max-w-xs rounded-2xl border border-slide-accent/40 bg-slide-bg/90 px-4 py-2.5 text-center shadow-[0_12px_30px_-8px_rgba(244,114,182,0.3)] backdrop-blur-md will-change-transform"
      >
        <p className="text-[10.5px] font-bold uppercase tracking-wider text-slide-accent">
          WAIT. Alvira... you were actually mine?
        </p>
        <p className="mt-0.5 text-xs leading-snug text-slide-fg/90">
          Top 0.001% of girlfriends worldwide.
        </p>
        <p className="mt-0.5 text-xs leading-snug text-slide-fg/90">
          No skips, no shuffle, no refund.
        </p>
      </motion.div>
    </div>
  );
}