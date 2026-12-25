/** The outside services the app reads from. Each address is a small, real request. */
export const SERVICES = [
  { name: "api.alquran.cloud", url: "https://api.alquran.cloud/v1/ayah/1:1/quran-uthmani" },
  { name: "api.quran.com", url: "https://api.quran.com/api/v4/quran/verses/uthmani?verse_key=1:1" },
  { name: "api.aladhan.com", url: "https://api.aladhan.com/v1/timings?latitude=35.697&longitude=-0.633&method=19" },
  { name: "www.mp3quran.net", url: "https://www.mp3quran.net/api/v3/riwayat?language=ar" },
  { name: "cdn.jsdelivr.net", url: "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-nawawi/1.min.json" },
  { name: "api.open-meteo.com", url: "https://api.open-meteo.com/v1/forecast?latitude=35.7&longitude=-0.63&current=temperature_2m" },
];

/** Milliseconds to a good answer, or null. Never answered from the browser's cache. */
export async function timeService(url: string): Promise<number | null> {
  const start = performance.now();
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(12000) });
    return res.ok ? Math.round(performance.now() - start) : null;
  } catch {
    return null;
  }
}

/** Whether a recording opens. Uses an audio element, as the player does, so servers without CORS headers work too. */
export function checkAudio(url: string, timeout = 15000): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio();
    const end = (ok: boolean) => {
      clearTimeout(timer);
      audio.onloadedmetadata = audio.onerror = null;
      audio.removeAttribute("src");
      resolve(ok);
    };
    const timer = setTimeout(() => end(false), timeout);
    audio.preload = "metadata";
    audio.onloadedmetadata = () => end(true);
    audio.onerror = () => end(false);
    audio.src = url;
  });
}

export async function usedStorage(): Promise<string> {
  const { usage = 0, quota = 0 } = (await navigator.storage?.estimate?.()) ?? {};
  const mb = (n: number) => (n / 1048576).toLocaleString("en", { maximumFractionDigits: n < 1e8 ? 1 : 0 });
  return `${mb(usage)} / ${mb(quota)} MB`;
}
