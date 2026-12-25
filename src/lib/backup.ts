import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { dayKey } from "./utils";
import { native } from "./offline";

/** Settings, reading and dhikr progress, listening history and favorites. Stars live on the server and are never in the file. */
const KEYS = ["hg-settings", "hg-progress", "hg-library"] as const;
interface Backup { app: "hidaya"; version: 1; data: Partial<Record<(typeof KEYS)[number], { state: Record<string, unknown>; version: number }>> }

export function makeBackup(): string {
  const data = Object.fromEntries(KEYS.flatMap((k) => { const v = localStorage.getItem(k); return v ? [[k, JSON.parse(v)]] : []; }));
  // Downloaded files stay on this device, so the list of them would be wrong anywhere else.
  if (data["hg-library"]) data["hg-library"].state.downloads = {};
  return JSON.stringify({ app: "hidaya", version: 1, data } satisfies Backup);
}

/** Replaces the saved data with the file's. Throws without changing anything when the file is not one of ours. */
export function restoreBackup(text: string): void {
  const b = JSON.parse(text) as Backup;
  if (b?.app !== "hidaya" || b.version !== 1 || typeof b.data !== "object" || !b.data) throw new Error("not a Hidaya backup");
  const entries = KEYS.flatMap((k) => (b.data[k] ? [[k, b.data[k]] as const] : []));
  if (!entries.length || entries.some(([, v]) => typeof v !== "object" || typeof v.state !== "object" || !v.state)) throw new Error("not a Hidaya backup");
  for (const [k, v] of entries) {
    // Fields missing from the file, or of another type, keep this device's value, so an edited file cannot break the app.
    const mine = JSON.parse(localStorage.getItem(k) ?? "null")?.state ?? {};
    const state = { ...mine };
    for (const [f, value] of Object.entries(v.state)) {
      const old = mine[f];
      if (old == null || value === null || (typeof old === typeof value && Array.isArray(old) === Array.isArray(value))) state[f] = value;
    }
    if (k === "hg-library") state.downloads = mine.downloads ?? {};
    localStorage.setItem(k, JSON.stringify({ ...v, state }));
  }
}

export async function saveBackupFile(): Promise<void> {
  const name = `hidaya-${dayKey()}.json`;
  if (native) {
    const { uri } = await Filesystem.writeFile({ path: name, data: makeBackup(), directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([makeBackup()], { type: "application/json" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
