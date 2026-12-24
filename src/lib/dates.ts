import type { Lang } from "@/data/types";
import { LOCALE } from "./i18n";

export function hijriDate(now: Date, lang: Lang, offsetDays = 0, tz?: string): string {
  const d = new Date(now.getTime() + offsetDays * 86400000);
  return new Intl.DateTimeFormat(`${LOCALE[lang]}-u-ca-islamic-umalqura-nu-latn`, { day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(d);
}
export function hijriParts(now: Date, offsetDays = 0, tz?: string) {
  const d = new Date(now.getTime() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", timeZone: tz }).formatToParts(d);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)!.value, 10);
  return { day: get("day"), month: get("month"), year: get("year") };
}
export const gregorianDate = (now: Date, lang: Lang, tz?: string) =>
  new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tz }).format(now);
export const clock = (d: Date, tz?: string) =>
  new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(d);
