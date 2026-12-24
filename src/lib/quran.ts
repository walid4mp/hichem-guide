import type { Lang } from "@/data/types";
import { SURAHS } from "@/data/surahs";
import type { Track } from "@/store/player";
import { getJson } from "./fetch";
import { normalize } from "./utils";

const API = "https://api.alquran.cloud/v1";
const QDC = "https://api.quran.com/api/v4";
export type Scope = "surah" | "juz" | "hizb";
export interface Verse { surah: number; ayah: number; text: string; translation?: string }

export const TRANSLATIONS: { id: string; label: string }[] = [
  { id: "en.sahih", label: "English, Saheeh International" }, { id: "fr.hamidullah", label: "Français, Hamidullah" },
  { id: "es.cortes", label: "Español, Cortés" }, { id: "de.bubenheim", label: "Deutsch, Bubenheim & Elyas" },
  { id: "tr.diyanet", label: "Türkçe, Diyanet" }, { id: "id.indonesian", label: "Bahasa Indonesia" }, { id: "ur.jalandhry", label: "اردو، جالندہری" },
];
export const defaultTranslation = (lang: Lang) => ({ ar: "", en: "en.sahih", fr: "fr.hamidullah" })[lang];

interface ApiAyah { number: number; text: string; numberInSurah: number; surah?: { number: number } }

/** The API glues the Basmala onto verse 1 of each surah. It is a separate line everywhere except Al-Fatihah. */
export function stripBasmala(text: string, surah: number, ayah: number): string {
  if (ayah !== 1 || surah === 1 || surah === 9) return text;
  const words = text.replace(/^\ufeff/, "").split(" ");
  return words.length > 4 && normalize(words[0]) === "بسم" ? words.slice(4).join(" ") : text;
}

async function edition(scope: Scope, n: number, ed: string): Promise<ApiAyah[]> {
  if (scope === "hizb") {
    const quarters = [0, 1, 2, 3].map((i) => (n - 1) * 4 + 1 + i);
    const parts = await Promise.all(quarters.map((q) => getJson<{ data: { ayahs: ApiAyah[] } }>(`${API}/hizbQuarter/${q}/${ed}`)));
    return parts.flatMap((p) => p.data.ayahs);
  }
  return (await getJson<{ data: { ayahs: ApiAyah[] } }>(`${API}/${scope}/${n}/${ed}`)).data.ayahs;
}

async function arabic(scope: Scope, n: number): Promise<Verse[]> {
  try {
    return (await edition(scope, n, "quran-uthmani")).map((a) => {
      const surah = a.surah?.number ?? n;
      return { surah, ayah: a.numberInSurah, text: stripBasmala(a.text, surah, a.numberInSurah) };
    });
  } catch (e) {
    const filter = { surah: "chapter_number", juz: "juz_number", hizb: "hizb_number" }[scope];
    const { verses } = await getJson<{ verses: { verse_key: string; text_uthmani: string }[] }>(`${QDC}/quran/verses/uthmani?${filter}=${n}`)
      .catch(() => { throw e; });
    return verses.map((v) => {
      const [surah, ayah] = v.verse_key.split(":").map(Number);
      return { surah, ayah, text: v.text_uthmani };
    });
  }
}

export async function loadVerses(scope: Scope, n: number, translation: string): Promise<Verse[]> {
  // A missing translation must not hide the Quran itself.
  const [ar, tr] = await Promise.all([arabic(scope, n), translation ? edition(scope, n, translation).catch(() => []) : []]);
  return ar.map((v, i) => ({ ...v, translation: tr[i]?.text }));
}

export async function loadVerse(surah: number, ayah: number, translation: string): Promise<Verse> {
  return (await loadVerses("surah", surah, translation))[ayah - 1];
}
/** Inclusive range within one surah. */
export async function loadRange(surah: number, from: number, to: number, translation: string): Promise<Verse[]> {
  return (await loadVerses("surah", surah, translation)).slice(from - 1, to);
}

// ───────── Recitation ─────────
export interface Reciter { id: string; name: readonly [string, string, string]; islamic?: { id: string; kbps: number[] }; everyayah?: string }
export const RECITERS: Reciter[] = [
  { id: "alafasy", name: ["مشاري راشد العفاسي", "Mishary Alafasy", "Mishary Alafasy"], islamic: { id: "ar.alafasy", kbps: [128, 64] }, everyayah: "Alafasy_128kbps" },
  { id: "abdulbasit", name: ["عبد الباسط عبد الصمد", "Abdul Basit", "Abdul Basit"], islamic: { id: "ar.abdulbasitmurattal", kbps: [192, 64] }, everyayah: "Abdul_Basit_Murattal_192kbps" },
  { id: "muaiqly", name: ["ماهر المعيقلي", "Maher Al-Muaiqly", "Maher Al-Muaiqly"], islamic: { id: "ar.mahermuaiqly", kbps: [128, 64] }, everyayah: "MaherAlMuaiqly128kbps" },
  { id: "ghamdi", name: ["سعد الغامدي", "Saad Al-Ghamdi", "Saad Al-Ghamdi"], everyayah: "Ghamadi_40kbps" },
  { id: "sudais", name: ["عبد الرحمن السديس", "Abdurrahman As-Sudais", "Abdurrahman As-Sudais"], islamic: { id: "ar.abdurrahmaansudais", kbps: [192, 64] }, everyayah: "Abdurrahmaan_As-Sudais_192kbps" },
  { id: "husary", name: ["محمود خليل الحصري", "Mahmoud Al-Husary", "Mahmoud Al-Husary"], islamic: { id: "ar.husary", kbps: [128, 64] }, everyayah: "Husary_128kbps" },
  { id: "minshawi", name: ["محمد صديق المنشاوي", "Al-Minshawi", "Al-Minshawi"], islamic: { id: "ar.minshawi", kbps: [128] }, everyayah: "Minshawy_Murattal_128kbps" },
  { id: "english", name: ["ترجمة صوتية إنجليزية", "English translation (Ibrahim Walk)", "Traduction anglaise (Ibrahim Walk)"], islamic: { id: "en.walk", kbps: [192] }, everyayah: "English/Sahih_Intnl_Ibrahim_Walk_192kbps" },
  { id: "french", name: ["ترجمة صوتية فرنسية", "French translation (Youssouf Leclerc)", "Traduction française (Youssouf Leclerc)"], islamic: { id: "fr.leclerc", kbps: [128] } },
];

const pad = (n: number) => String(n).padStart(3, "0");

export function verseTrack(reciterId: string, surah: number, ayah: number, label = ""): Track {
  const r = RECITERS.find((x) => x.id === reciterId) ?? RECITERS[0];
  const global = SURAHS[surah - 1].offset + ayah;
  return {
    key: `${surah}:${ayah}`,
    label,
    urls: [
      ...(r.islamic?.kbps.map((k) => `https://cdn.islamic.network/quran/audio/${k}/${r.islamic!.id}/${global}.mp3`) ?? []),
      ...(r.everyayah ? [`https://everyayah.com/data/${r.everyayah}/${pad(surah)}${pad(ayah)}.mp3`] : []),
    ],
  };
}

export interface LibraryReciter { id: string; name: string; server: string; surahs: Set<number> }
export async function loadLibrary(lang: Lang): Promise<LibraryReciter[]> {
  type Api = { reciters: { id: number; name: string; moshaf: { id: number; name: string; server: string; surah_list: string }[] }[] };
  const { reciters } = await getJson<Api>(`https://www.mp3quran.net/api/v3/reciters?language=${{ ar: "ar", en: "eng", fr: "fr" }[lang]}`);
  return reciters
    .flatMap((r) => r.moshaf.map((m) => ({
      id: `${r.id}-${m.id}`, name: `${r.name}، ${m.name}`.replace("،", lang === "ar" ? "،" : ","), server: m.server,
      surahs: new Set(m.surah_list.split(",").map(Number)),
    })))
    .sort((a, b) => a.name.localeCompare(b.name, lang));
}
export const libraryTrack = (r: LibraryReciter, surah: number): Track => ({ key: `full:${surah}`, label: r.name, urls: [`${r.server}${pad(surah)}.mp3`] });
