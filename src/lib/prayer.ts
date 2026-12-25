import { CalculationMethod, CalculationParameters, Coordinates, PrayerTimes, Qibla } from "adhan";
import type { Place } from "@/data/places";
import type { L3 } from "@/data/types";
import type { Offsets } from "./content";
import { getJson } from "./fetch";

export const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerName = (typeof PRAYERS)[number];
export type TimeName = PrayerName | "sunrise" | "imsak" | "midnight" | "lastThird";
export interface PrayerDay { date: string; times: Record<TimeName, Date> }

const API_KEYS: Record<Exclude<TimeName, "midnight" | "lastThird">, string> = {
  fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha",
  imsak: "Imsak",
};
interface ApiDay { timings: Record<string, string>; date: { gregorian: { date: string } } }

/** Calendar date (YYYY-MM-DD) in a time zone, `offset` days from `now`. */
export function dateIn(tz: string, now: Date, offset = 0): string {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

function params(method?: number): CalculationParameters {
  switch (method) {
    case 2: return CalculationMethod.NorthAmerica();
    case 4: return CalculationMethod.UmmAlQura();
    case 5: return CalculationMethod.Egyptian();
    case 10: return CalculationMethod.Qatar();
    case 12: return new CalculationParameters("Other", 12, 12);
    case 13: return CalculationMethod.Turkey();
    case 16: return CalculationMethod.Dubai();
    case 17: case 20: return CalculationMethod.Singapore();
    case 18: return new CalculationParameters("Other", 18, 18);
    case 19: return new CalculationParameters("Other", 18, 17);
    case 21: return new CalculationParameters("Other", 19, 17);
    default: return CalculationMethod.MuslimWorldLeague();
  }
}

/**
 * The night runs from Maghrib to the next Fajr. api.aladhan.com measures to sunrise instead, so its own values are not used.
 * The next Fajr is taken as today's plus a day, which is within about two minutes.
 */
export function nightTimes(maghrib: Date, fajr: Date): { midnight: Date; lastThird: Date } {
  const start = maghrib.getTime();
  const length = fajr.getTime() + 86400000 - start;
  return { midnight: new Date(start + length / 2), lastThird: new Date(start + (length * 2) / 3) };
}

/** On-device calculation, used when api.aladhan.com does not respond. */
export function computeDay(place: Place, date: string): PrayerDay {
  const [y, m, d] = date.split("-").map(Number);
  const p = new PrayerTimes(new Coordinates(place.lat, place.lng), new Date(y, m - 1, d), params(place.method));
  return {
    date,
    times: {
      fajr: p.fajr, sunrise: p.sunrise, dhuhr: p.dhuhr, asr: p.asr, maghrib: p.maghrib, isha: p.isha,
      imsak: new Date(p.fajr.getTime() - 600000), ...nightTimes(p.maghrib, p.fajr),
    },
  };
}

/** Moves each prayer by the given minutes. Imsak follows Fajr, and the night is measured again. */
export function applyOffsets(day: PrayerDay, offsets: Offsets): PrayerDay {
  const move = (name: TimeName, by = offsets[name] ?? 0) => new Date(day.times[name].getTime() + by * 60000);
  const fajr = move("fajr");
  const maghrib = move("maghrib");
  return {
    ...day,
    times: { fajr, maghrib, sunrise: move("sunrise"), dhuhr: move("dhuhr"), asr: move("asr"), isha: move("isha"), imsak: move("imsak", offsets.fajr), ...nightTimes(maghrib, fajr) },
  };
}

/** The first time still ahead. The last third after midnight belongs to the day before, which `days` starts from today without. */
export function upcoming(days: PrayerDay[], name: TimeName, now: Date): Date | null {
  const today = days[0].times;
  // Before Fajr, the night in progress began at yesterday's Maghrib, within a minute or two of today's less one day.
  const early = name === "lastThird" || name === "midnight" ? [new Date(today[name].getTime() - 86400000)] : [];
  return [...early, ...days.map((d) => d.times[name])].find((t) => t > now) ?? null;
}

async function fetchMonth(place: Place, year: number, month: number): Promise<Map<string, PrayerDay>> {
  const q = new URLSearchParams({ latitude: String(place.lat), longitude: String(place.lng), iso8601: "true" });
  if (place.method) q.set("method", String(place.method));
  const { data } = await getJson<{ data: ApiDay[] }>(`https://api.aladhan.com/v1/calendar/${year}/${month}?${q}`, {
    timeout: 8000,
    valid: (v) => Array.isArray(v.data) && v.data.length > 27 && !Number.isNaN(Date.parse(v.data[0].timings.Fajr.replace(/ \(.*\)$/, ""))),
  });
  return new Map(
    data.map((day) => {
      const date = day.date.gregorian.date.split("-").reverse().join("-"); // DD-MM-YYYY → YYYY-MM-DD
      const times = Object.fromEntries(
        Object.entries(API_KEYS).map(([k, api]) => [k, new Date(day.timings[api].replace(/ \(.*\)$/, ""))]),
      ) as Record<keyof typeof API_KEYS, Date>;
      return [date, { date, times: { ...times, ...nightTimes(times.maghrib, times.fajr) } }];
    }),
  );
}

/** Eight days from today: seven to show, plus tomorrow's Fajr after the last Isha. */
export async function loadWeek(place: Place, now = new Date()): Promise<{ days: PrayerDay[]; offline: boolean }> {
  const dates = Array.from({ length: 8 }, (_, i) => dateIn(place.tz, now, i));
  try {
    const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
    const maps = await Promise.all(months.map((m) => fetchMonth(place, +m.slice(0, 4), +m.slice(5))));
    const all = new Map(maps.flatMap((m) => [...m]));
    return { days: dates.map((d) => all.get(d) ?? computeDay(place, d)), offline: false };
  } catch {
    return { days: dates.map((d) => computeDay(place, d)), offline: true };
  }
}

export function nextPrayer(days: PrayerDay[], now: Date): { name: PrayerName; at: Date } | null {
  for (const day of days) for (const name of PRAYERS) if (day.times[name] > now) return { name, at: day.times[name] };
  return null;
}

/** Calculation methods offered by hand, with their api.aladhan.com numbers. */
export const METHODS: { id: number; name: L3 }[] = [
  { id: 19, name: ["وزارة الشؤون الدينية، الجزائر (18°/17°)", "Ministry of Religious Affairs, Algeria (18°/17°)", "Ministère des Affaires religieuses, Algérie (18°/17°)"] },
  { id: 21, name: ["وزارة الأوقاف، المغرب (19°/17°)", "Ministry of Habous, Morocco (19°/17°)", "Ministère des Habous, Maroc (19°/17°)"] },
  { id: 18, name: ["تونس (18°/18°)", "Tunisia (18°/18°)", "Tunisie (18°/18°)"] },
  { id: 3, name: ["رابطة العالم الإسلامي (18°/17°)", "Muslim World League (18°/17°)", "Ligue islamique mondiale (18°/17°)"] },
  { id: 4, name: ["أم القرى، مكة", "Umm Al-Qura, Makkah", "Oumm Al-Qoura, La Mecque"] },
  { id: 5, name: ["الهيئة المصرية العامة للمساحة", "Egyptian General Authority of Survey", "Autorité égyptienne de topographie"] },
  { id: 12, name: ["مسلمو فرنسا (12°/12°)", "Muslims of France (12°/12°)", "Musulmans de France (12°/12°)"] },
  { id: 2, name: ["أمريكا الشمالية ISNA (15°/15°)", "ISNA, North America (15°/15°)", "ISNA, Amérique du Nord (15°/15°)"] },
];

export const qiblaBearing = (lat: number, lng: number) => Qibla(new Coordinates(lat, lng));

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":");
}
