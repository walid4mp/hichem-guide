import { useEffect, useState } from "react";

const CACHE = "hg-content-v1";

async function fetchOnce(url: string, timeout: number): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

/** Reads a saved response without going to the network. */
export async function getCached<T>(url: string): Promise<T | null> {
  try {
    const hit = "caches" in globalThis ? await (await caches.open(CACHE)).match(url) : null;
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

/**
 * Fetches JSON from the first URL that answers. Scripture never changes, so good responses are kept
 * in the Cache API and later visits work offline.
 */
export async function getJson<T>(urls: string | string[], { timeout = 12000, valid }: { timeout?: number; valid?: (v: T) => boolean } = {}): Promise<T> {
  const list = typeof urls === "string" ? [urls] : urls;
  const cache = "caches" in globalThis ? await caches.open(CACHE).catch(() => null) : null;
  for (const url of list) {
    const hit = await cache?.match(url).catch(() => undefined);
    if (hit) return hit.json();
  }
  let error: unknown;
  for (const url of list) {
    try {
      const res = await fetchOnce(url, timeout);
      const copy = res.clone();
      const json = (await res.json()) as T;
      if (valid && !valid(json)) throw new Error(`unexpected response from ${url}`);
      cache?.put(url, copy).catch(() => {}); // storage may be full; the data is still usable
      return json;
    } catch (e) {
      error = e;
    }
  }
  throw error;
}

export interface Loaded<T> { data: T | undefined; error: boolean; loading: boolean; retry: () => void }

/** Runs `load` whenever `key` changes. A null key means "nothing to load yet". */
export function useLoad<T>(key: string | null, load: () => Promise<T>): Loaded<T> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ key: string | null; data?: T; error: boolean }>({ key: null, error: false });
  useEffect(() => {
    if (key === null) return;
    let live = true;
    load().then(
      (data) => live && setState({ key, data, error: false }),
      () => live && setState({ key, error: true }),
    );
    return () => { live = false; };
    // `load` is a fresh closure every render; `key` identifies what it loads.
  }, [key, attempt]);
  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    error: current && state.error,
    loading: key !== null && !(current && (state.error || state.data !== undefined)),
    retry: () => { setState({ key: null, error: false }); setAttempt((n) => n + 1); },
  };
}
