import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { FileTransfer } from "@capacitor/file-transfer";
import { type Recording, useLibrary } from "@/store/library";
import { useSettings } from "@/store/settings";

const AUDIO = "hidaya-audio-v1";
export const native = Capacitor.isNativePlatform();

type Connection = { type?: string; saveData?: boolean };
/** True only when the device says it is on mobile data. Many desktop browsers do not say, and are taken as Wi-Fi. */
export const onMobileData = () => {
  const c = (navigator as Navigator & { connection?: Connection }).connection;
  return c?.type === "cellular" || c?.saveData === true;
};
export class MobileDataError extends Error {}

const busy = new Set<string>();
/** Keeps one recording on the device. */
export async function download(r: Recording): Promise<void> {
  if (busy.has(r.url) || useLibrary.getState().downloads[r.url]) return;
  if (useSettings.getState().wifiOnly && onMobileData()) throw new MobileDataError();
  busy.add(r.url);
  try {
    if (native) {
      const path = `audio/${r.key.replace(/[^\w-]/g, "_")}.mp3`;
      await Filesystem.mkdir({ path: "audio", directory: Directory.Data, recursive: true }).catch(() => {}); // already there
      const { uri } = await Filesystem.getUri({ path, directory: Directory.Data });
      try {
        await FileTransfer.downloadFile({ url: r.url, path: uri });
      } catch (e) {
        await Filesystem.deleteFile({ path, directory: Directory.Data }).catch(() => {}); // half a file must not look whole
        throw e;
      }
      const { size } = await Filesystem.stat({ path, directory: Directory.Data });
      useLibrary.getState().setDownload(r, path, size);
    } else {
      const res = await fetch(r.url);
      if (!res.ok) throw new Error(`${res.status} ${r.url}`);
      const blob = await res.blob();
      await (await caches.open(AUDIO)).put(r.url, new Response(blob));
      useLibrary.getState().setDownload(r, "cache", blob.size);
    }
  } finally {
    busy.delete(r.url);
  }
}

export async function removeDownload(url: string): Promise<void> {
  const d = useLibrary.getState().downloads[url];
  if (!d) return;
  if (d.place === "cache") await (await caches.open(AUDIO)).delete(url);
  else await Filesystem.deleteFile({ path: d.place, directory: Directory.Data }).catch(() => {});
  useLibrary.getState().removeDownload(url);
}

export const isDownloaded = (url: string) => url in useLibrary.getState().downloads;
/** A playable address for a downloaded file, or null when the system has cleared it. */
export async function localUrl(url: string): Promise<string | null> {
  const d = useLibrary.getState().downloads[url];
  if (!d) return null;
  try {
    if (d.place === "cache") {
      const hit = await (await caches.open(AUDIO)).match(url);
      if (hit) return URL.createObjectURL(await hit.blob());
    } else {
      await Filesystem.stat({ path: d.place, directory: Directory.Data });
      return Capacitor.convertFileSrc((await Filesystem.getUri({ path: d.place, directory: Directory.Data })).uri);
    }
  } catch { /* treated as gone, below */ }
  useLibrary.getState().removeDownload(url);
  return null;
}
