import type { Lang } from "@/data/types";
import { getCached, getJson } from "./fetch";

const CDN = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions";
export type Collection = "bukhari" | "muslim" | "nawawi";
/** `id` is unique in the data. `n` is the number people cite, which several narrations of one hadith can share. */
export interface Hadith { id: number; n: number; ar: string; tr?: string }

interface Edition { hadiths: { hadithnumber: number; arabicnumber?: number; text: string; reference?: { book: number } }[] }
const PREFIX: Record<Lang, string> = { ar: "ara", en: "eng", fr: "fra" };
const url = (lang: Lang, c: Collection, path: string) => `${CDN}/${PREFIX[lang]}-${c}${path}.min.json`;
const file = (lang: Lang, c: Collection, path: string) =>
  getJson<Edition>([url(lang, c, path), `${CDN}/${PREFIX[lang]}-${c}${path}.json`], { timeout: 60000, valid: (v) => Array.isArray(v.hadiths) });

/** Muslim is cited by the Arabic edition's numbers. The service writes narrations of one hadith as decimals, such as 8.01 and 8.02. */
export const citedNumber = (h: { hadithnumber: number; arabicnumber?: number }) => Math.floor(h.arabicnumber || h.hadithnumber);

async function load(c: Collection, path: string, lang: Lang): Promise<Hadith[]> {
  const [ar, tr] = await Promise.all([file("ar", c, path), lang === "ar" ? null : file(lang, c, path).catch(() => null)]);
  const byNumber = new Map(tr?.hadiths.map((h) => [h.hadithnumber, h.text]));
  // Some numbers are blank in the source because the hadith repeats elsewhere.
  return ar.hadiths.filter((h) => h.text.trim()).map((h) => ({ id: h.hadithnumber, n: citedNumber(h), ar: h.text, tr: byNumber.get(h.hadithnumber) || undefined }));
}
export async function loadSection(c: Collection, section: number, lang: Lang): Promise<Hadith[]> {
  try {
    return await load(c, `/sections/${section}`, lang);
  } catch (e) {
    // The whole collection may have been downloaded earlier for a search. It holds every section.
    const whole = await getCached<Edition>(url("ar", c, ""));
    const numbers = new Set(whole?.hadiths.filter((h) => h.reference?.book === section).map((h) => h.hadithnumber));
    if (!numbers.size) throw e;
    return (await load(c, "", lang)).filter((h) => numbers.has(h.id));
  }
}
export const loadCollection = (c: Collection, lang: Lang) => load(c, "", lang);
