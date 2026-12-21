import { useCallback, useEffect, useRef, useState } from "react";

export type MusicTrack = {
  durationSec: number | null;
  currentTimeSec: number;
};

type StartOptions = {
  immediate?: boolean;
};

type Player = {
  start: (opts?: StartOptions) => void;
  stop: () => void;
  dispose: () => void;
  setStartOffset?: (offsetSec: number) => void;
  subscribe?: (listener: (track: MusicTrack) => void) => () => void;
  getTrack?: () => MusicTrack;
};

const TARGET_VOLUME = 0.7;
const FADE_IN_MS = 450; // Snappy enough to be heard on Slide 1 right after "Got it"
const FADE_OUT_MS = 350;

const CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63],
  [164.81, 196.0, 246.94, 293.66],
  [146.83, 174.61, 220.0, 261.63],
  [130.81, 164.81, 196.0, 246.94],
];
const BAR = 2.6;

function createSynth(): Player {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  let step = 0;
  let nextTime = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  const note = (
    freq: number,
    at: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(vol, at + Math.min(0.25, dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  };

  const schedule = () => {
    while (nextTime < ctx.currentTime + 0.6) {
      const chord = CHORDS[step % CHORDS.length] ?? [];
      chord.forEach((f) => note(f, nextTime, BAR * 1.05, "triangle", 0.07));
      chord.forEach((f, i) =>
        note(f * 4, nextTime + (i * BAR) / 4, 1.1, "sine", 0.05),
      );
      step += 1;
      nextTime += BAR;
    }
  };

  return {
    start(opts) {
      void ctx.resume();
      nextTime = Math.max(nextTime, ctx.currentTime + 0.05);
      master.gain.cancelScheduledValues(ctx.currentTime);
      if (opts?.immediate) {
        master.gain.setValueAtTime(0.9, ctx.currentTime);
      } else {
        master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.12);
      }
      schedule();
      timer ??= setInterval(schedule, 200);
    },
    stop() {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    dispose() {
      if (timer) clearInterval(timer);
      void ctx.close();
    },
  };
}

function createFilePlayer(url: string, initialOffsetSec = 0): Player {
  const audio = new Audio(url);
  audio.preload = "auto";
  audio.loop = true;
  audio.volume = 0;

  let startOffsetSec = Math.max(0, initialOffsetSec);
  let pendingSeekListener: (() => void) | null = null;
  let hasAppliedInitialOffset = false;
  let fadeRafId: number | null = null;
  let retryCleanup: (() => void) | null = null;
  let playToken = 0;

  const clearRetry = () => {
    retryCleanup?.();
    retryCleanup = null;
  };

  const cancelFade = () => {
    if (fadeRafId !== null) {
      window.cancelAnimationFrame(fadeRafId);
      fadeRafId = null;
    }
  };

  const rampVolume = (
    target: number,
    durationMs: number,
    tokenAtStart: number,
    onDone?: () => void,
  ) => {
    cancelFade();
    const clampedTarget = Math.min(1, Math.max(0, target));
    const startVol = audio.volume;

    if (durationMs <= 0 || Math.abs(clampedTarget - startVol) < 0.001) {
      if (tokenAtStart === playToken) {
        audio.volume = clampedTarget;
      }
      onDone?.();
      return;
    }

    const startTime = performance.now();
    const tick = (now: number) => {
      if (tokenAtStart !== playToken) {
        fadeRafId = null;
        return;
      }
      const progress = Math.min(1, (now - startTime) / durationMs);
      audio.volume = startVol + (clampedTarget - startVol) * progress;
      if (progress < 1) {
        fadeRafId = window.requestAnimationFrame(tick);
      } else {
        fadeRafId = null;
        onDone?.();
      }
    };
    fadeRafId = window.requestAnimationFrame(tick);
  };

  const applyOffsetNow = () => {
    if (startOffsetSec <= 0) return;
    if (Number.isFinite(audio.duration) && audio.duration > startOffsetSec) {
      audio.currentTime = startOffsetSec;
    }
  };

  const seekToOffset = (offsetSec: number, force = false) => {
    const nextOffset = Math.max(0, offsetSec);
    const changed = nextOffset !== startOffsetSec;
    startOffsetSec = nextOffset;

    if (!force && !changed && hasAppliedInitialOffset) return;

    if (pendingSeekListener) {
      audio.removeEventListener("loadedmetadata", pendingSeekListener);
      pendingSeekListener = null;
    }

    const finish = () => {
      hasAppliedInitialOffset = true;
      applyOffsetNow();
    };

    if (audio.readyState >= 1) {
      finish();
    } else {
      pendingSeekListener = () => {
        pendingSeekListener = null;
        finish();
      };
      audio.addEventListener("loadedmetadata", pendingSeekListener, {
        once: true,
      });
    }
  };

  seekToOffset(startOffsetSec, true);

  const readTrack = (): MusicTrack => ({
    durationSec:
      Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : null,
    currentTimeSec: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
  });

  return {
    start(opts) {
      const token = ++playToken;
      clearRetry();
      cancelFade();

      audio.muted = false;

      if (!audio.paused && audio.volume >= TARGET_VOLUME - 0.05) {
        return;
      }

      if (audio.paused) {
        // Start with a small audible floor on Slide 1 so it's never stuck at 0
        audio.volume = opts?.immediate ? Math.min(TARGET_VOLUME, 0.25) : 0.08;
        if (
          startOffsetSec > 0 &&
          !hasAppliedInitialOffset &&
          Number.isFinite(audio.duration) &&
          audio.duration > startOffsetSec
        ) {
          audio.currentTime = startOffsetSec;
          hasAppliedInitialOffset = true;
        }
      }

      const attemptPlay = () => {
        void audio
          .play()
          .then(() => {
            if (token !== playToken) return;
            if (opts?.immediate) {
              audio.volume = TARGET_VOLUME;
            } else {
              rampVolume(TARGET_VOLUME, FADE_IN_MS, token);
            }
          })
          .catch(() => {
            if (token !== playToken) return;
            clearRetry();

            const retry = () => {
              clearRetry();
              if (token !== playToken) return;
              audio.muted = false;
              void audio
                .play()
                .then(() => {
                  if (token === playToken) {
                    audio.volume = TARGET_VOLUME;
                  }
                })
                .catch(() => {});
            };

            audio.addEventListener("canplay", retry, { once: true });
            window.addEventListener("pointerdown", retry, {
              once: true,
              capture: true,
            });
            retryCleanup = () => {
              audio.removeEventListener("canplay", retry);
              window.removeEventListener("pointerdown", retry, {
                capture: true,
              });
            };
          });
      };

      attemptPlay();
    },
    stop() {
      const token = ++playToken;
      clearRetry();
      rampVolume(0, FADE_OUT_MS, token, () => {
        if (token === playToken) {
          audio.pause();
        }
      });
    },
    setStartOffset(offsetSec: number) {
      seekToOffset(offsetSec);
    },
    dispose() {
      playToken += 1;
      clearRetry();
      cancelFade();
      if (pendingSeekListener) {
        audio.removeEventListener("loadedmetadata", pendingSeekListener);
        pendingSeekListener = null;
      }
      audio.pause();
      audio.volume = 0;
      audio.src = "";
    },
    getTrack: readTrack,
    subscribe(listener) {
      const emit = () => listener(readTrack());
      audio.addEventListener("loadedmetadata", emit);
      audio.addEventListener("durationchange", emit);
      audio.addEventListener("timeupdate", emit);
      audio.addEventListener("play", emit);
      audio.addEventListener("pause", emit);
      emit();
      return () => {
        audio.removeEventListener("loadedmetadata", emit);
        audio.removeEventListener("durationchange", emit);
        audio.removeEventListener("timeupdate", emit);
        audio.removeEventListener("play", emit);
        audio.removeEventListener("pause", emit);
      };
    },
  };
}

export function useMusic(musicUrl: string, startOffsetSec = 0) {
  const player = useRef<Player | null>(null);
  const loadedUrl = useRef<string | null>(null);
  const appliedOffset = useRef<number | null>(null);
  const startOffsetRef = useRef(startOffsetSec);
  startOffsetRef.current = startOffsetSec;

  const unsubRef = useRef<(() => void) | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  const [track, setTrack] = useState<MusicTrack>({
    durationSec: null,
    currentTimeSec: 0,
  });

  const attachSubscription = useCallback((p: Player | null) => {
    if (!p?.subscribe) return undefined;
    return p.subscribe(setTrack);
  }, []);

  const ensurePlayer = useCallback(() => {
    if (player.current && loadedUrl.current === musicUrl) {
      return player.current;
    }
    unsubRef.current?.();
    unsubRef.current = undefined;
    player.current?.dispose();

    const nextPlayer = musicUrl
      ? createFilePlayer(musicUrl, startOffsetRef.current)
      : createSynth();
    player.current = nextPlayer;
    loadedUrl.current = musicUrl;
    appliedOffset.current = startOffsetRef.current;
    unsubRef.current = attachSubscription(nextPlayer);
    return nextPlayer;
  }, [attachSubscription, musicUrl]);

  const setOn = useCallback(
    (on: boolean, opts?: StartOptions) => {
      if (on) {
        const p = ensurePlayer();
        p.start(opts);
        setPlaying(true);
      } else {
        player.current?.stop();
        setPlaying(false);
      }
    },
    [ensurePlayer],
  );

  useEffect(() => {
    if (!musicUrl) return;
    const p = ensurePlayer();
    if (appliedOffset.current !== startOffsetSec) {
      p.setStartOffset?.(startOffsetSec);
      appliedOffset.current = startOffsetSec;
    }
  }, [ensurePlayer, musicUrl, startOffsetSec]);

  useEffect(
    () => () => {
      unsubRef.current?.();
      unsubRef.current = undefined;
      player.current?.dispose();
      player.current = null;
      loadedUrl.current = null;
      appliedOffset.current = null;
    },
    [],
  );

  return { playing, setOn, track };
}