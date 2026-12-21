/* ============================================================================
 *  ✏️  EDIT ME — everything shown in the Wrapped lives in this one file.
 *  Change the text, dates, song and photos here; no other file needs touching.
 * ========================================================================== */

export const CONTENT = {
  /* ---------- BASICS ---------- */
  name: "Alvira", // 👈 her name
  year: 2026,

/* ---------- BACKGROUND MUSIC ----------
- Leave empty ("") to play the built-in soft synth loop.
- To use your own song: put the MP3 in the /public folder (e.g. public/our-song.mp3)
- and set musicUrl to "/our-song.mp3". */
  musicUrl: "/sound/LANY.mp3",
  musicStartSec: 30, // 👈 start 30s into the MP3 (0 or omit to start from the beginning)

  /* ---------- SLIDE 1: INTRO ---------- */
  intro: {
    question: "Ready to see what you couldn't stop loving this year?",
    button: "Let's Go",
  },

  /* ---------- SLIDE 2: MINUTES TOGETHER ---------- */
  minutes: {
      lead: "You spent",
      value: 525600, // 👈 the big number
      tail: "minutes being the best girlfriend ever.",
      subtext: "That puts you in the top 0.001% of partners worldwide.",
  },

  /* ---------- SLIDE 3: TOP DATES (ranked 1 → 5) ---------- */
  topDates: [
    "25x — After-Office Seblak & Gacoan (we're hungry)",
    "17x — Matcha vs. Cookies & Cream (she loves it)",
    "3x — 'Running' Dates (Mostly Just Walking & Yap)",
    "2x — Photobooths (1 Good Pic, 10 Cursed Ones)",
    "∞ — Vidcall & Staring at the Ceiling Together",
  ],

  /* ---------- SLIDE 4: TOP SONG ---------- */
  song: {
    title: "Prettiest Thing I’ve Ever Seen", // 👈 song title
    artist: "LANY", // 👈 artist
    caption: "Zero skips. Permanent repeat. Still not over how pretty you are.",
    cover: "/img/album.jpeg", // 👈 swap for your own image, e.g. "/cover.jpg" (file in /public)
    length: "4:08",
  },

  /* ---------- SLIDE 5: PHOTO MEMORIES ----------
   * Swap each `src` for your own photo, e.g. "/photos/first-date.jpg" (file in /public/photos). */
  memories: [
    { src: "/img/Start.jpeg", date: "Sept 3, 2026", caption: "well, well, well... plot twist unlocked." },
    { src: "/img/jujur.jpeg", date: "Sept 21, 2026", caption: "First pic from her! (Instant save.)" },
    { src: "/img/jalan.jpeg", date: "Oct 4, 2026", caption: "First ice cream date(?) — already melting." },
    { src: "/img/soft.jpeg", date: "Oct 22, 2026", caption: "Soft launch era. Hehe." },
    { src: "/vid/notyet.mp4", date: "Nov 16, 2026", caption: "Still not over it—SHE'S SO GORGEOUS." },
    { src: "/vid/gorg.mp4", date: "Nov 16, 2026", caption: "Photobooth with my (not yet) gf." },
    { src: "/img/run.jpeg", date: "Nov 23, 2026", caption: "Running date + a little surprise at the finish line." },
    { src: "/img/suprise.jpeg", date: "Nov 23, 2026", caption: "Surpriseee!" },
    { src: "/img/bad.jpeg", date: "Dec 3, 2026", caption: "Bad movie, at least it's a movie date." },
    { src: "/img/mine.jpeg", date: "Dec 7, 2026", caption: "Certified cute gf. No skips." },
    { src: "/vid/done.mp4", date: "Dec 7, 2026", caption: "Yes, she's mine—and I'm endlessly grateful." },
  ],

  /* ---------- SLIDE 6: AURA ---------- */
  aura: {
    label: "Your Relationship Aura",
    lead: "Your aura is",
    value: "Soulmate Blurry & Chaotic Good.",
    traits: [
      { label: "Supportive & Kind", percent: 100 },
      { label: "Sweet", percent: 90 },
      { label: "Funny & Clumsy", percent: 67 },
      { label: "Flirty", percent: 60 },
      { label: "Hangry", percent: 30 },

    ],
  },

  /* ---------- SLIDE 7: SUMMARY CARD ---------- */
  summary: {
    loveNote:
      "Thank you for being my favorite part of every single day. Here's to many more years together.💙\n\nUp next in the queue: 2027 with you.",
    signature: "— Rv", // 👈 sign it with your name
  },
};

export const RELATIONSHIP_MILESTONES = {
firstMet: {
    label: "Since we first met",
    sublabel: "Where the story started",
    // Replace with your exact date & time (YYYY-MM-DDTHH:mm:ss+07:00)
    isoDate: "2026-09-03T20:31:00+07:00",
  },
  officiallyDating: {
    label: "Since we officially dated",
    sublabel: "And every minute since",
    // Replace with your exact date & time (YYYY-MM-DDTHH:mm:ss+07:00)
    isoDate: "2026-11-25T00:00:00+07:00",
  },} as const;

export function getMinutesSince(
  value: string | Date | { isoDate: string } | undefined,
): number {
  if (!value) return 0;

  const raw =
    typeof value === "object" && !(value instanceof Date) ? value.isoDate : value;
  const parsed = raw instanceof Date ? raw.getTime() : Date.parse(raw);

  if (Number.isNaN(parsed)) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed) / 60_000));
}

export type WrappedContent = typeof CONTENT;
