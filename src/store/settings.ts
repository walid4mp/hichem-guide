import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Lang } from "@/data/types";
import type { Offsets } from "@/lib/content";

export type LocationChoice =
  | { kind: "wilaya"; code: number }
  | { kind: "city"; id: string }
  | { kind: "gps"; lat: number; lng: number };

interface Settings {
  lang: Lang;
  theme: "light" | "dark" | null; // null follows the device
  location: LocationChoice;
  adhanAlert: boolean;
  method: number | null; // null follows the chosen place
  offsets: Offsets; // minutes added to each prayer
  reminders: { prayers: boolean; friday: boolean; witr: boolean; lastThird: boolean };
  dataSaver: boolean;
  wifiOnly: boolean;
  autoDownload: boolean;
  quranFont: "uthmani" | "amiri" | "cairo";
  hijriOffset: number;
  chime: boolean;
  reciter: string;
  translation: string | null; // null follows the interface language, "" hides it
  quranSize: number;
  audioRate: number;
  speechRate: number;
  voices: Partial<Record<Lang, string>>;
  set: (patch: Partial<Omit<Settings, "set">>) => void;
}

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      lang: "ar",
      theme: null,
      location: { kind: "wilaya", code: 31 }, // Oran
      adhanAlert: false,
      method: null,
      offsets: {},
      reminders: { prayers: false, friday: false, witr: false, lastThird: false },
      dataSaver: false,
      wifiOnly: true,
      autoDownload: false,
      quranFont: "uthmani",
      hijriOffset: 0,
      chime: true,
      reciter: "alafasy",
      translation: null,
      quranSize: 28,
      audioRate: 1,
      speechRate: 1,
      voices: {},
      set: (patch) => set(patch),
    }),
    { name: "hg-settings" },
  ),
);

export function isDark(theme: Settings["theme"]): boolean {
  return theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

export function applyAppearance({ lang, theme }: Pick<Settings, "lang" | "theme">) {
  const el = document.documentElement;
  el.lang = lang;
  el.dir = lang === "ar" ? "rtl" : "ltr";
  el.classList.toggle("dark", isDark(theme));
}
