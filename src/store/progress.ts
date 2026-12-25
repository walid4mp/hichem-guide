import { create } from "zustand";
import { persist } from "zustand/middleware";
import { dayKey } from "@/lib/utils";

export interface DayStats { count: number; completed: number }

interface Progress {
  bookmark: { surah: number; ayah: number } | null;
  last: { surah: number; ayah: number } | null; // where reading stopped, kept without asking
  wird: { days: number; start: string } | null;
  versesRead: Record<string, number>; // day → surahs opened, drives the reading challenge
  storyRead: string[];
  storySaved: string[];
  favorites: string[];
  counts: { day: string; byId: Record<string, number> };
  stats: Record<string, DayStats>;
  khatma: number[];
  khatmasDone: number;
  tasbeeh: { phrase: number; count: number; target: number; total: number };
  challenges: Record<string, string[]>;
  quizWins: number;

  setBookmark: (surah: number, ayah: number) => void;
  setLast: (surah: number, ayah: number) => void;
  setWird: (days: number | null) => void;
  markSurahOpened: () => void;
  toggle: (list: "storyRead" | "storySaved" | "favorites", id: string) => void;
  countDhikr: (id: string, target: number) => number;
  resetDhikr: (id: string) => void;
  toggleJuz: (n: number) => void;
  newKhatma: () => void;
  tapTasbeeh: () => void;
  setTasbeeh: (patch: Partial<Progress["tasbeeh"]>) => void;
  toggleChallenge: (id: string) => void;
  addQuizWin: () => void;
}

const bump = (stats: Record<string, DayStats>, count: number, completed: number) => {
  const day = dayKey();
  const s = stats[day] ?? { count: 0, completed: 0 };
  return { ...stats, [day]: { count: s.count + count, completed: s.completed + completed } };
};
const flip = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export const useProgress = create<Progress>()(
  persist(
    (set, get) => ({
      bookmark: null,
      last: null,
      wird: null,
      versesRead: {},
      storyRead: [],
      storySaved: [],
      favorites: [],
      counts: { day: dayKey(), byId: {} },
      stats: {},
      khatma: [],
      khatmasDone: 0,
      tasbeeh: { phrase: 0, count: 0, target: 33, total: 0 },
      challenges: {},
      quizWins: 0,

      setBookmark: (surah, ayah) => set({ bookmark: { surah, ayah } }),
      setLast: (surah, ayah) => set({ last: { surah, ayah } }),
      setWird: (days) => set({ wird: days ? { days, start: dayKey() } : null }),
      markSurahOpened: () => set((s) => ({ versesRead: { [dayKey()]: (s.versesRead[dayKey()] ?? 0) + 1 } })),
      toggle: (list, id) => set((s) => ({ [list]: flip(s[list], id) })),
      countDhikr: (id, target) => {
        const day = dayKey();
        const byId = get().counts.day === day ? get().counts.byId : {}; // counters restart each day
        const current = byId[id] ?? 0;
        if (current >= target) return current;
        const next = current + 1;
        set((s) => ({ counts: { day, byId: { ...byId, [id]: next } }, stats: bump(s.stats, 1, next === target ? 1 : 0) }));
        return next;
      },
      resetDhikr: (id) => set((s) => ({ counts: { ...s.counts, byId: { ...s.counts.byId, [id]: 0 } } })),
      toggleJuz: (n) => set((s) => ({ khatma: flip(s.khatma, n) })),
      newKhatma: () => set((s) => (s.khatma.length === 30 ? { khatma: [], khatmasDone: s.khatmasDone + 1, wird: s.wird && { ...s.wird, start: dayKey() } } : s)),
      tapTasbeeh: () => set((s) => ({
        tasbeeh: { ...s.tasbeeh, count: s.tasbeeh.count + 1, total: s.tasbeeh.total + 1 },
        stats: bump(s.stats, 1, 0),
      })),
      setTasbeeh: (patch) => set((s) => ({ tasbeeh: { ...s.tasbeeh, ...patch } })),
      toggleChallenge: (id) => set((s) => ({ challenges: { ...s.challenges, [dayKey()]: flip(s.challenges[dayKey()] ?? [], id) } })),
      addQuizWin: () => set((s) => ({ quizWins: s.quizWins + 1 })),
    }),
    { name: "hg-progress" },
  ),
);

/** How many juz the plan expects by the end of today. */
export function wirdTarget(wird: { days: number; start: string }, today = dayKey()): number {
  const day = Math.floor((Date.parse(today) - Date.parse(wird.start)) / 86400000) + 1;
  return Math.min(30, Math.max(1, Math.ceil((day * 30) / wird.days)));
}

/** Consecutive days with at least one dhikr, ending today (or yesterday if today has none yet). */
export function streak(stats: Record<string, DayStats>, today = new Date()): number {
  const d = new Date(today);
  if (!stats[dayKey(d)]?.count) d.setDate(d.getDate() - 1);
  let n = 0;
  while (stats[dayKey(d)]?.count) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
