import type { Lang } from "@/data/types";
import { SURAHS } from "@/data/surahs";
import type { Track } from "@/store/player";
import { useSettings } from "@/store/settings";
import type { Recording, Riwaya } from "@/store/library";
import type { Override } from "./content";
import { getCached, getJson } from "./fetch";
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

interface ApiAyah { number: number; text: string; numberInSurah: number; surah?: { number: number }; juz?: number; hizbQuarter?: number }
type WholeQuran = { data: { surahs: { number: number; ayahs: ApiAyah[] }[] } };

/** The API glues the Basmala onto verse 1 of each surah. It is a separate line everywhere except Al-Fatihah. */
export function stripBasmala(text: string, surah: number, ayah: number): string {
  if (ayah !== 1 || surah === 1 || surah === 9) return text;
  const words = text.replace(/^\ufeff/, "").split(" ");
  return words.length > 4 && normalize(words[0]) === "بسم" ? words.slice(4).join(" ") : text;
}

const wholeUrl = (ed: string) => `${API}/quran/${ed}`;
const isWhole = (v: WholeQuran) => v.data?.surahs?.length === 114;
/** Keeps the full Arabic text, and a translation when one is chosen, for reading without a connection. */
export async function downloadQuran(translation: string): Promise<void> {
  await Promise.all(["quran-uthmani", translation].filter(Boolean).map((ed) => getJson<WholeQuran>(wholeUrl(ed), { timeout: 120000, valid: isWhole })));
}
export const quranDownloaded = async (translation: string) =>
  (await Promise.all(["quran-uthmani", translation].filter(Boolean).map((ed) => getCached<WholeQuran>(wholeUrl(ed))))).every(Boolean);

export function sliceQuran(whole: WholeQuran, scope: Scope, n: number): ApiAyah[] {
  const surahs = scope === "surah" ? whole.data.surahs.filter((s) => s.number === n) : whole.data.surahs;
  return surahs.flatMap((s) => s.ayahs.map((a) => ({ ...a, surah: { number: s.number } })))
    .filter((a) => scope === "surah" || (scope === "juz" ? a.juz === n : Math.ceil(a.hizbQuarter! / 4) === n));
}

async function edition(scope: Scope, n: number, ed: string): Promise<ApiAyah[]> {
  const saved = await getCached<WholeQuran>(wholeUrl(ed));
  return saved ? sliceQuran(saved, scope, n) : fetchEdition(scope, n, ed);
}

async function fetchEdition(scope: Scope, n: number, ed: string): Promise<ApiAyah[]> {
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
  // Data saver tries the smallest file first.
  const kbps = [...(r.islamic?.kbps ?? [])].sort((a, b) => (useSettings.getState().dataSaver ? a - b : 0));
  return {
    key: `${surah}:${ayah}`,
    label,
    urls: [
      ...(kbps.map((k) => `https://cdn.islamic.network/quran/audio/${k}/${r.islamic!.id}/${global}.mp3`)),
      ...(r.everyayah ? [`https://everyayah.com/data/${r.everyayah}/${pad(surah)}${pad(ayah)}.mp3`] : []),
    ],
  };
}

export interface Mushaf {
  id: string; reciterId: string; reciter: string; riwaya: Riwaya; riwayaName: string; style: string; server: string; surahs: Set<number>;
}
export const riwayaOf = (name: string): Riwaya => (/ورش|warsh|warch/i.test(name) ? "warsh" : /حفص|hafs/i.test(name) ? "hafs" : "other");

type LibraryApi = { reciters: { id: number; name: string; moshaf: { id: number; name: string; server: string; surah_list: string }[] }[] };
export function parseLibrary({ reciters }: LibraryApi, lang: Lang): Mushaf[] {
  return reciters
    .flatMap((r) => r.moshaf.map((m) => {
      // Names look like "ورش عن نافع - مرتل": the riwaya, then the style of recitation.
      const cut = m.name.lastIndexOf(" - ");
      return {
        id: `${r.id}-${m.id}`, reciterId: String(r.id), reciter: r.name.trim(), server: m.server,
        riwaya: riwayaOf(m.name), riwayaName: (cut > 0 ? m.name.slice(0, cut) : m.name).trim(), style: cut > 0 ? m.name.slice(cut + 3).trim() : "",
        surahs: new Set(m.surah_list.split(",").map(Number).filter((n) => n >= 1 && n <= 114)),
      };
    }))
    // The fullest mushaf comes first, so opening a reciter shows their main recording.
    .sort((a, b) => a.reciter.localeCompare(b.reciter, lang) || b.surahs.size - a.surahs.size);
}

/** Applies what admins changed: replacement audio addresses and added reciters. */
export function applyOverrides(library: Mushaf[], overrides: Override[]): Mushaf[] {
  const servers = new Map(overrides.filter((o) => o.kind === "audio_server").map((o) => [o.target, String(o.data.server)]));
  const added = overrides.filter((o) => o.kind === "reciter").map((o): Mushaf => {
    const d = o.data;
    const list = String(d.surahs ?? "").split(/[,،\s]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
    const riwaya = d.riwaya === "warsh" || d.riwaya === "other" ? d.riwaya : "hafs";
    return {
      id: `x-${o.id}`, reciterId: `x:${o.target}`, reciter: String(d.name ?? o.target), riwaya,
      riwayaName: String(d.riwaya_name || { hafs: "حفص عن عاصم", warsh: "ورش عن نافع", other: "" }[riwaya]), style: String(d.style ?? ""),
      server: String(d.server), surahs: new Set(list.length ? list : SURAHS.map((s) => s.n)),
    };
  });
  return [...added, ...library.map((m) => (servers.has(m.id) ? { ...m, server: servers.get(m.id)! } : m))];
}

export async function loadLibrary(lang: Lang): Promise<Mushaf[]> {
  return parseLibrary(await getJson<LibraryApi>(`https://www.mp3quran.net/api/v3/reciters?language=${{ ar: "ar", en: "eng", fr: "fr" }[lang]}`, { valid: (v) => Array.isArray(v.reciters) }), lang);
}

export const recordingOf = (m: Mushaf, surah: number): Recording => ({
  key: `${m.id}:${surah}`, url: `${m.server}${pad(surah)}.mp3`, surah, mushaf: m.id, reciter: m.reciter, riwaya: m.riwaya, riwayaName: m.riwayaName,
});
/** `sep` joins the reciter and the riwaya in the player: both are always shown. */
export const recordingTrack = (r: Recording, sep: string): Track => ({ key: `full:${r.key}`, label: `${r.reciter}${sep}${r.riwayaName}`, urls: [r.url], recording: r });
