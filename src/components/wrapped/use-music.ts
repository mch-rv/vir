import { useCallback, useEffect, useRef, useState } from "react";

/* ----------------------------------------------------------------------------
- Background music.
- - With a musicUrl (see src/lib/wrapped-content.ts) it loops that MP3.
- - Without one it plays a soft lofi-style chord loop made in the browser.
- - Optional startOffsetSec sets where MP3 playback starts (in seconds).
- -------------------------------------------------------------------------- */

export type MusicTrack = {
  durationSec: number | null;
  currentTimeSec: number;
};

type Player = {
  start: () => void;
  stop: () => void;
  dispose: () => void;
  setStartOffset?: (offsetSec: number) => void;
  subscribe?: (listener: (track: MusicTrack) => void) => () => void;
  getTrack?: () => MusicTrack;
};

const TARGET_VOLUME = 0.7;
const FADE_IN_MS = 1500;
const FADE_OUT_MS = 450;

// Fmaj7 → Em7 → Dm7 → Cmaj7
const CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63],
  [164.81, 196.0, 246.94, 293.66],
  [146.83, 174.61, 220.0, 261.63],
  [130.81, 164.81, 196.0, 246.94],
];
const BAR = 2.6; // seconds per chord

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
      // chime arpeggio on top
      chord.forEach((f, i) =>
        note(f * 4, nextTime + (i * BAR) / 4, 1.1, "sine", 0.05),
      );
      step += 1;
      nextTime += BAR;
    }
  };

  return {
    start() {
      void ctx.resume();
      nextTime = Math.max(nextTime, ctx.currentTime + 0.08);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.3);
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
    clearRetry();
    if (fadeRafId !== null) {
      window.cancelAnimationFrame(fadeRafId);
      fadeRafId = null;
    }
  };

  const rampVolume = (
    target: number,
    durationMs: number,
    onDone?: () => void,
  ) => {
    cancelFade();
    const clampedTarget = Math.min(1, Math.max(0, target));
    const startVol = audio.volume;
    if (durationMs <= 0 || Math.abs(clampedTarget - startVol) < 0.001) {
      audio.volume = clampedTarget;
      onDone?.();
      return;
    }

    const startTime = performance.now();
    const tick = (now: number) => {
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
    start() {
      const token = ++playToken;
      cancelFade();

      if (!audio.paused && audio.volume >= TARGET_VOLUME - 0.02) {
        return;
      }

      if (audio.paused) {
        audio.volume = 0;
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
            rampVolume(TARGET_VOLUME, FADE_IN_MS);
          })
          .catch(() => {
            if (token !== playToken) return;
            clearRetry();

            const retry = () => {
              clearRetry();
              if (token !== playToken) return;
              void audio
                .play()
                .then(() => {
                  if (token === playToken) {
                    rampVolume(TARGET_VOLUME, FADE_IN_MS);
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
      playToken += 1;
      clearRetry();
      rampVolume(0, FADE_OUT_MS, () => {
        audio.pause();
      });
    },
    setStartOffset(offsetSec: number) {
      seekToOffset(offsetSec);
    },
    dispose() {
      playToken += 1;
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
      const onPlay = () => emit();
      const onPause = () => emit();
      audio.addEventListener("loadedmetadata", emit);
      audio.addEventListener("durationchange", emit);
      audio.addEventListener("timeupdate", emit);
      audio.addEventListener("play", onPlay);
      audio.addEventListener("pause", onPause);
      emit();
      return () => {
        audio.removeEventListener("loadedmetadata", emit);
        audio.removeEventListener("durationchange", emit);
        audio.removeEventListener("timeupdate", emit);
        audio.removeEventListener("play", onPlay);
        audio.removeEventListener("pause", onPause);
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

  // Must be called from a tap/click so the browser allows sound.
  const setOn = useCallback(
    (on: boolean) => {
      if (on) {
        const p = ensurePlayer();
        p.start();
        setPlaying(true);
      } else {
        player.current?.stop();
        setPlaying(false);
      }
    },
    [ensurePlayer],
  );

  // Preload MP3 and sync offset changes without recreating the player.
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