import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Riwaya = "hafs" | "warsh" | "other";
/** One surah by one reciter, with enough to show and replay it offline. */
export interface Recording { key: string; url: string; surah: number; mushaf: string; reciter: string; riwaya: Riwaya; riwayaName: string }
export interface Heard extends Recording { at: number; position: number; duration: number }

interface Library {
  history: Heard[];
  favorites: Recording[];
  /** url → where the file is kept. "cache" is the browser's storage; anything else is a file on the phone. */
  downloads: Record<string, { recording: Recording; place: string; bytes: number }>;
  heard: (r: Recording, position?: number, duration?: number) => void;
  toggleFavorite: (r: Recording) => void;
  clearHistory: () => void;
  setDownload: (r: Recording, place: string, bytes: number) => void;
  removeDownload: (url: string) => void;
}
const LIMIT = 200;

export const useLibrary = create<Library>()(
  persist(
    (set) => ({
      history: [],
      favorites: [],
      downloads: {},
      heard: (r, position, duration) => set((s) => {
        const old = s.history.find((h) => h.key === r.key);
        const entry: Heard = { ...r, at: Date.now(), position: position ?? old?.position ?? 0, duration: duration ?? old?.duration ?? 0 };
        return { history: [entry, ...s.history.filter((h) => h !== old)].slice(0, LIMIT) };
      }),
      toggleFavorite: (r) => set((s) => ({ favorites: s.favorites.some((f) => f.key === r.key) ? s.favorites.filter((f) => f.key !== r.key) : [r, ...s.favorites] })),
      clearHistory: () => set({ history: [] }),
      setDownload: (recording, place, bytes) => set((s) => ({ downloads: { ...s.downloads, [recording.url]: { recording, place, bytes } } })),
      removeDownload: (url) => set((s) => { const { [url]: _, ...downloads } = s.downloads; return { downloads }; }),
    }),
    { name: "hg-library" },
  ),
);
