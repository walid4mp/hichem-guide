export type Lang = "ar" | "en" | "fr";
/** One piece of text in the three interface languages, in the order ar, en, fr. */
export type L3 = readonly [ar: string, en: string, fr: string];
export const LANG_INDEX: Record<Lang, 0 | 1 | 2> = { ar: 0, en: 1, fr: 2 };
