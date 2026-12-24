/**
 * Checks bundled scripture and every external API against the live services. Needs internet access.
 *   npm run verify:content
 * Behind a proxy: NODE_USE_ENV_PROXY=1 npm run verify:content
 */
import { ADHKAR } from "../src/data/adhkar.ts";
import { ASBAB } from "../src/data/asbab.ts";
import { HADITH_BOOKS } from "../src/data/hadithBooks.ts";
import { QUOTES } from "../src/data/quotes.ts";
import type { Source } from "../src/data/sources.ts";
import { SURAHS } from "../src/data/surahs.ts";
import { RECITERS, verseTrack } from "../src/lib/quran.ts";

let failures = 0;
const report = (ok: boolean, name: string, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${detail}`}`);
};
const get = async (url: string) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};
const check = async (name: string, fn: () => Promise<unknown>) => {
  try { report(!!(await fn()), name, "unexpected response"); } catch (e) { report(false, name, String((e as Error).cause ?? e)); }
};
/** Consonants only: spelling of long vowels differs between the Uthmani and everyday scripts. */
const bare = (s: string) => s.normalize("NFKD").replace(/[^\u0621-\u064a]/g, "").replace(/[\u0621-\u0627\u0640\u0648-\u064a]/g, "");

const sharesRun = (a: string, b: string, size = 30) =>
  Array.from({ length: Math.max(0, a.length - size + 1) }, (_, i) => a.slice(i, i + size)).some((run) => b.includes(run));

async function quotes() {
  const { data } = await get("https://api.alquran.cloud/v1/quran/quran-simple");
  const verses: string[][] = data.surahs.map((s: { ayahs: { text: string }[] }) => s.ayahs.map((a) => a.text));
  report(verses.every((v, i) => v.length === SURAHS[i].verses), "verse counts of all 114 surahs");
  const items: [string, string, Source][] = [
    ...ADHKAR.flatMap((d) => d.sources.filter(([id]) => id === "quran").map((s): [string, string, Source] => [d.id, d.text[0], s])),
    ...QUOTES.filter((q) => q.source[0] === "quran").map((q): [string, string, Source] => [q.id, q.text[0], q.source]),
  ];
  for (const [id, text, [, ref]] of items) {
    const [, s, from, to] = String(ref).match(/^(\d+):(\d+)(?:-(\d+))?$/)!;
    const original = bare(verses[+s - 1].slice(+from - 1, +(to ?? from)).join(" "));
    const mine = bare(text);
    // A dua may start partway through the first verse and carry on after the last, so a long shared run also counts.
    report(original.includes(mine) || mine.includes(original) || sharesRun(original, mine), `quote ${id} (${ref})`);
  }
}

const CDN = "https://cdn.jsdelivr.net/gh";
const head = async (url: string) => (await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20000) })).ok;
await Promise.all([
  quotes().catch((e) => report(false, "Quran quotes", String(e.cause ?? e))),
  check("alquran juz", async () => (await get("https://api.alquran.cloud/v1/juz/30/quran-uthmani")).data.ayahs[0].surah.number === 78),
  check("alquran hizbQuarter", async () => (await get("https://api.alquran.cloud/v1/hizbQuarter/1/quran-uthmani")).data.ayahs[0].numberInSurah === 1),
  check("alquran translation", async () => (await get("https://api.alquran.cloud/v1/surah/1/fr.hamidullah")).data.ayahs.length === 7),
  check("aladhan calendar", async () => !Number.isNaN(Date.parse((await get("https://api.aladhan.com/v1/calendar/2026/12?latitude=35.697&longitude=-0.633&method=19&iso8601=true")).data[0].timings.Fajr.replace(/ \(.*\)$/, "")))),
  check("mp3quran reciters", async () => (await get("https://www.mp3quran.net/api/v3/reciters?language=ar")).reciters[0].moshaf[0].server),
  ...[14, 16, 91, 169].map((id) => check(`quran.com tafsir ${id}`, async () => (await get(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/2:255`)).tafsir.text)),
  check("wahidi", async () => (await get(`${CDN}/spa5k/tafsir_api@main/tafsir/en-asbab-al-nuzul-by-al-wahidi/2.json`)).ayahs.length),
  ...(["bukhari", "muslim"] as const).map((c) => check(`hadith books ${c}`, async () => {
    const n = HADITH_BOOKS[c].length;
    const { metadata } = await get(`${CDN}/fawazahmed0/hadith-api@1/editions/eng-${c}/sections/${n}.min.json`);
    console.log(`     last ${c} book: "${Object.values(metadata.section)[0]}" / ours "${HADITH_BOOKS[c][n - 1].en}"`);
    return true;
  })),
  check("nawawi", async () => (await get(`${CDN}/fawazahmed0/hadith-api@1/editions/ara-nawawi.min.json`)).hadiths.length >= 40),
  check("weather", async () => typeof (await get("https://api.open-meteo.com/v1/forecast?latitude=35.7&longitude=-0.63&current=temperature_2m,weather_code")).current.temperature_2m === "number"),
  ...RECITERS.flatMap((r) => verseTrack(r.id, 2, 255).urls.map((url) => check(`audio ${r.id} ${url}`, () => head(url)))),
  check("adhan audio", () => head("https://cdn.aladhan.com/audio/adhans/a1.mp3")),
]);
console.log(`\n${ASBAB.length} asbab, ${ADHKAR.length} adhkar bundled. ${failures ? `${failures} check(s) failed.` : "All checks passed."}`);
process.exit(failures ? 1 : 0);
