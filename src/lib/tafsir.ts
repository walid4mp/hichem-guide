import type { L3 } from "@/data/types";
import { getJson } from "./fetch";

const QDC = "https://api.quran.com/api/v4/tafsirs";
const CDN = "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir";

export interface TafsirBook { id: string; name: L3; lang: "ar" | "en"; qdc: number; slug: string }
export const TAFSIRS: TafsirBook[] = [
  { id: "muyassar", name: ["التفسير الميسر", "Al-Muyassar", "Al-Muyassar"], lang: "ar", qdc: 16, slug: "ar-tafsir-muyassar" },
  { id: "ibn-kathir", name: ["ابن كثير", "Ibn Kathir (Arabic)", "Ibn Kathir (arabe)"], lang: "ar", qdc: 14, slug: "ar-tafsir-ibn-kathir" },
  { id: "saadi", name: ["السعدي", "As-Sa'di", "As-Sa'di"], lang: "ar", qdc: 91, slug: "ar-tafseer-al-saddi" },
  { id: "ibn-kathir-en", name: ["ابن كثير (إنجليزي)", "Ibn Kathir (English)", "Ibn Kathir (anglais)"], lang: "en", qdc: 169, slug: "en-tafisr-ibn-kathir" },
];

/** Turns tafsir HTML into plain paragraphs, so nothing from the API is ever injected as markup. */
export function htmlToParagraphs(html: string): string[] {
  const doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h[1-6]|div|li)>/gi, "\n"), "text/html");
  return (doc.body.textContent ?? "").split(/\n+/).map((s) => s.trim()).filter(Boolean);
}

export async function loadTafsir(book: TafsirBook, surah: number, ayah: number): Promise<string[]> {
  type Qdc = { tafsir?: { text?: string }; text?: string };
  const json = await getJson<Qdc>([`${QDC}/${book.qdc}/by_ayah/${surah}:${ayah}`, `${CDN}/${book.slug}/${surah}/${ayah}.json`], {
    valid: (v) => !!(v.tafsir?.text ?? v.text),
  });
  return htmlToParagraphs(json.tafsir?.text ?? json.text ?? "");
}

/** Al-Wahidi's Asbab al-Nuzul for one verse. Empty when the book has nothing on it. */
export async function loadWahidi(surah: number, ayah: number): Promise<string[]> {
  type Book = { ayahs: { ayah: number; text: string }[] };
  const { ayahs } = await getJson<Book>(`${CDN}/en-asbab-al-nuzul-by-al-wahidi/${surah}.json`);
  return htmlToParagraphs(ayahs.find((a) => a.ayah === ayah)?.text ?? "");
}
