import { useCallback, useEffect, useRef, useState } from "react";

/* ----------------------------------------------------------------------------
- Background music.
- - With a musicUrl (see src/lib/wrapped-content.ts) it loops that MP3.
- - Without one it plays a soft lofi-style chord loop made in the browser.
- -------------------------------------------------------------------------- */

export type MusicTrack = {
  durationSec: number | null;
  currentTimeSec: number;
};

type AudioGraph = {
  ctx: AudioContext;
  gain: GainNode;
};

type Player = {
  start: () => void;
  stop: () => void;
  dispose: () => void;
  subscribe?: (listener: (track: MusicTrack) => void) => () => void;
  getTrack?: () => MusicTrack;
};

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
      chord.forEach((f, i) => note(f * 4, nextTime + (i * BAR) / 4, 1.1, "sine", 0.05));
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

function createFilePlayer(url: string): Player {
  const audio = new Audio(url);
  audio.preload = "metadata";
  audio.loop = true;

  let graph: AudioGraph | null = null;
  let stopTimer: number | null = null;

  const ensureGraph = (): AudioGraph | null => {
    if (graph) return graph;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(audio);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    source.connect(gain).connect(ctx.destination);
    graph = { ctx, gain };
    return graph;
  };

  const fadeTo = (target: number, durationSec: number) => {
    if (!graph) return;
    const { ctx, gain } = graph;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
    gain.gain.exponentialRampToValueAtTime(Math.max(target, 0.0001), now + durationSec);
  };

  const readTrack = (): MusicTrack => ({
    durationSec:
      Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null,
    currentTimeSec: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
  });

  return {
    start() {
      if (stopTimer !== null) {
        window.clearTimeout(stopTimer);
        stopTimer = null;
      }

      const g = ensureGraph();
      if (g && g.ctx.state === "suspended") {
        void g.ctx.resume().catch(() => undefined);
      }

      if (g) {
        g.gain.gain.cancelScheduledValues(g.ctx.currentTime);
        g.gain.gain.setValueAtTime(0.0001, g.ctx.currentTime);
      }

      void audio.play().then(
        () => fadeTo(0.7, 1.5), // Smooth 1.5s fade-in to your original 0.7 level
        () => undefined,
      );
    },
    stop() {
      if (stopTimer !== null) {
        window.clearTimeout(stopTimer);
        stopTimer = null;
      }

      if (graph) {
        fadeTo(0.0001, 0.45);
        stopTimer = window.setTimeout(() => {
          audio.pause();
        }, 480);
      } else {
        audio.pause();
      }
    },
    dispose() {
      if (stopTimer !== null) {
        window.clearTimeout(stopTimer);
        stopTimer = null;
      }
      audio.pause();
      audio.src = "";
      if (graph) {
        void graph.ctx.close().catch(() => undefined);
        graph = null;
      }
    },
    getTrack: readTrack,
    subscribe(listener) {
      const emit = () => listener(readTrack());
      audio.addEventListener("loadedmetadata", emit);
      audio.addEventListener("durationchange", emit);
      audio.addEventListener("timeupdate", emit);
      emit();
      return () => {
        audio.removeEventListener("loadedmetadata", emit);
        audio.removeEventListener("durationchange", emit);
        audio.removeEventListener("timeupdate", emit);
      };
    },
  };
}

export function useMusic(musicUrl: string) {
  const player = useRef<Player | null>(null);
  const loadedUrl = useRef<string | null>(null);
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

    const nextPlayer = musicUrl ? createFilePlayer(musicUrl) : createSynth();
    player.current = nextPlayer;
    loadedUrl.current = musicUrl;
    unsubRef.current = attachSubscription(nextPlayer);
    return nextPlayer;
  }, [attachSubscription, musicUrl]);

  // Must be called from a tap/click so the browser allows sound.
  const setOn = useCallback(
    (on: boolean) => {
      if (on) {
        const p = ensurePlayer();
        p.start();
      } else {
        player.current?.stop();
      }
      setPlaying(on);
    },
    [ensurePlayer],
  );

  // Preload MP3 metadata on mount so Slide 4 knows the duration before "Let's go".
  useEffect(() => {
    if (!musicUrl) return;
    ensurePlayer();
  }, [ensurePlayer, musicUrl]);

  useEffect(
    () => () => {
      unsubRef.current?.();
      unsubRef.current = undefined;
      player.current?.dispose();
      player.current = null;
      loadedUrl.current = null;
    },
    [],
  );

  return { playing, setOn, track };
}