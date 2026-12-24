import type { L3 } from "./types";

export type SourceId = "quran" | "bukhari" | "muslim" | "abudawud" | "tirmidhi" | "nasai" | "ibnmajah" | "ahmad" | "hakim";
export type Source = readonly [SourceId, (string | number)?];
export type Grade = "quran" | "sahih" | "hasan";

export const SOURCE_NAMES: Record<SourceId, L3> = {
  quran: ["القرآن", "Quran", "Coran"], bukhari: ["البخاري", "al-Bukhari", "al-Boukhari"], muslim: ["مسلم", "Muslim", "Mouslim"],
  abudawud: ["أبو داود", "Abu Dawud", "Abou Dawoud"], tirmidhi: ["الترمذي", "at-Tirmidhi", "at-Tirmidhi"], nasai: ["النسائي", "an-Nasa'i", "an-Nasa'i"],
  ibnmajah: ["ابن ماجه", "Ibn Majah", "Ibn Majah"], ahmad: ["أحمد", "Ahmad", "Ahmad"], hakim: ["الحاكم", "al-Hakim", "al-Hakim"],
};
export const GRADES: Record<Grade, L3> = {
  quran: ["قرآن كريم", "Quran", "Coran"], sahih: ["صحيح", "Sahih (authentic)", "Sahih (authentique)"], hasan: ["حسن", "Hasan (good)", "Hassan (bon)"],
};
export const formatSources = (list: readonly Source[], pick: (v: L3) => string, separator: string) =>
  list.map(([id, ref]) => [pick(SOURCE_NAMES[id]), ref].filter(Boolean).join(" ")).join(separator);
