import { Play } from "lucide-react";
import { useState } from "react";
import { type TKey, useT } from "@/lib/i18n";
import { normalize } from "@/lib/utils";
import { type Heard, type Recording, type Riwaya, useLibrary } from "@/store/library";
import { Empty } from "./common";
import { DownloadButton, RecordingFavorite, RiwayaSelect, usePlayRecording } from "./ReciterLibrary";
import { Button } from "./ui/button";
import { SearchInput, Select } from "./ui/input";
import { Progress } from "./ui/misc";
import { useSurahName } from "./VersePassage";

export const minuteSecond = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60].filter((_, i) => i || s >= 3600).map((n) => String(n).padStart(2, "0")).join(":");

const VIEWS = { history: ["history", "noHistory"], favorites: ["favorites", "noFavoriteAudio"], downloads: ["downloads", "noDownloads"] } as const satisfies Record<string, readonly [TKey, TKey]>;

/** History, favorites and downloads, filtered by riwaya, reciter or surah. */
export function Listening() {
  const { t, sep } = useT();
  const { history, favorites, downloads, clearHistory } = useLibrary();
  const [view, setView] = useState<keyof typeof VIEWS>("history");
  const [query, setQuery] = useState("");
  const [riwaya, setRiwaya] = useState<Riwaya | "">("");
  const name = useSurahName();
  const play = usePlayRecording();
  const q = normalize(query);
  const all: (Recording & Partial<Heard>)[] = view === "history" ? history : view === "favorites" ? favorites : Object.values(downloads).map((d) => d.recording);
  const shown = all.filter((r) => (!riwaya || r.riwaya === riwaya) && (!q || normalize(`${r.reciter} ${name(r.surah)}`).includes(q)));
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Select wrapperClassName="sm:w-48" aria-label={t("myListening")} value={view} onChange={(e) => setView(e.target.value as keyof typeof VIEWS)}>{Object.entries(VIEWS).map(([k, [label]]) => <option key={k} value={k}>{t(label)}</option>)}</Select>
        <SearchInput className="flex-1" label={t("searchListening")} value={query} onChange={(e) => setQuery(e.target.value)} />
        <RiwayaSelect value={riwaya} onChange={setRiwaya} />
      </div>
      {!shown.length ? <Empty>{t(all.length ? "noResults" : VIEWS[view][1])}</Empty> : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {shown.map((r) => {
            const place = view === "history" && r.position && r.duration ? r.position : 0;
            return (
              <li key={r.key} className="flex items-center gap-1 p-2">
                <button type="button" onClick={() => play([r], 0, place)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-start hover:bg-muted">
                  <Play className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{name(r.surah)}</span>
                    <span className="block truncate text-sm text-muted-foreground">{r.reciter}{sep}{r.riwayaName}</span>
                    {place > 0 && <><span className="block text-sm text-gold-ink">{t("resumeAt", { n: minuteSecond(place) })}</span><Progress value={place / r.duration!} label={t("position")} className="mt-1 h-1" /></>}
                  </span>
                </button>
                <RecordingFavorite recording={r} /><DownloadButton recording={r} />
              </li>
            );
          })}
        </ul>
      )}
      {view === "history" && history.length > 0 && <Button variant="outline" size="sm" onClick={clearHistory}>{t("clearHistory")}</Button>}
    </div>
  );
}
