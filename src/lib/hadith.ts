import type { Lang } from "@/data/types";
import { getJson } from "./fetch";

const CDN = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions";
export type Collection = "bukhari" | "muslim" | "nawawi";
export interface Hadith { n: number; ar: string; tr?: string }

interface Edition { hadiths: { hadithnumber: number; text: string }[] }
const PREFIX: Record<Lang, string> = { ar: "ara", en: "eng", fr: "fra" };
const file = (lang: Lang, c: Collection, path: string) =>
  getJson<Edition>([`${CDN}/${PREFIX[lang]}-${c}${path}.min.json`, `${CDN}/${PREFIX[lang]}-${c}${path}.json`], { timeout: 60000, valid: (v) => Array.isArray(v.hadiths) });

async function load(c: Collection, path: string, lang: Lang): Promise<Hadith[]> {
  const [ar, tr] = await Promise.all([file("ar", c, path), lang === "ar" ? null : file(lang, c, path).catch(() => null)]);
  const byNumber = new Map(tr?.hadiths.map((h) => [h.hadithnumber, h.text]));
  // Some numbers are blank in the source because the hadith repeats elsewhere.
  return ar.hadiths.filter((h) => h.text.trim()).map((h) => ({ n: h.hadithnumber, ar: h.text, tr: byNumber.get(h.hadithnumber) || undefined }));
}
export const loadSection = (c: Collection, section: number, lang: Lang) => load(c, `/sections/${section}`, lang);
export const loadCollection = (c: Collection, lang: Lang) => load(c, "", lang);
