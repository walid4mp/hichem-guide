import { Check, ChevronLeft, ChevronRight, Download, Loader2, Play, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { FEATURED, type FeaturedReciter, type ReciterGroup } from "@/data/reciters";
import { useLoad } from "@/lib/fetch";
import { LOCALE, type TKey, useT } from "@/lib/i18n";
import { download, MobileDataError, removeDownload } from "@/lib/offline";
import { applyOverrides, loadLibrary, type Mushaf, recordingOf, recordingTrack } from "@/lib/quran";
import { cn, normalize } from "@/lib/utils";
import { usePublic } from "@/store/content";
import { type Recording, type Riwaya, useLibrary } from "@/store/library";
import { usePlayer } from "@/store/player";
import { Async, Empty, FavoriteButton } from "./common";
import { Button } from "./ui/button";
import { Dialog, DialogContent } from "./ui/dialog";
import { SearchInput, Select } from "./ui/input";
import { useSurahName } from "./VersePassage";

export const RIWAYAT: Riwaya[] = ["hafs", "warsh", "other"];
export const RIWAYA_TEXT: Record<Riwaya, TKey> = { hafs: "hafs", warsh: "warsh", other: "otherRiwayat" };

export function RiwayaSelect({ value, onChange }: { value: Riwaya | ""; onChange: (r: Riwaya | "") => void }) {
  const { t } = useT();
  return (
    <Select wrapperClassName="sm:w-48" aria-label={t("riwaya")} value={value} onChange={(e) => onChange(e.target.value as Riwaya | "")}>
      <option value="">{t("allRiwayat")}</option>{RIWAYAT.map((r) => <option key={r} value={r}>{t(RIWAYA_TEXT[r])}</option>)}
    </Select>
  );
}

/** Every mushaf the app can play: mp3quran.net plus what admins added or corrected. */
export function useMushafs(enabled = true) {
  const { lang } = useT();
  const overrides = usePublic((s) => s.overrides);
  const state = useLoad(enabled ? `library:${lang}` : null, () => loadLibrary(lang));
  const data = useMemo(() => state.data && applyOverrides(state.data, overrides), [state.data, overrides]);
  return { ...state, data };
}

export function usePlayRecording() {
  const { sep } = useT();
  const name = useSurahName();
  /** Plays one surah, then the ones after it by the same reciter. */
  return (list: Recording[], start = 0, position = 0) =>
    usePlayer.getState().playTracks(name(list[start].surah), list.map((r) => ({ ...recordingTrack(r, sep), title: name(r.surah) })), start, position);
}

export function DownloadButton({ recording }: { recording: Recording }) {
  const { t } = useT();
  const saved = useLibrary((s) => recording.url in s.downloads);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await download(recording);
      toast.success(t("downloaded"));
    } catch (e) {
      toast.error(t(e instanceof MobileDataError ? "mobileData" : "downloadFailed"));
    } finally {
      setBusy(false);
    }
  };
  if (saved) return <Button variant="ghost" size="iconSm" aria-label={t("removeDownload")} onClick={() => void removeDownload(recording.url)}><Trash2 className="size-4" /></Button>;
  return <Button variant="ghost" size="iconSm" disabled={busy} aria-label={t(busy ? "downloading" : "download")} onClick={run}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}</Button>;
}

export function RecordingFavorite({ recording }: { recording: Recording }) {
  const on = useLibrary((s) => s.favorites.some((f) => f.key === recording.key));
  return <FavoriteButton on={on} onClick={() => useLibrary.getState().toggleFavorite(recording)} />;
}

const useAvailability = () => {
  const { t } = useT();
  return (m: Mushaf) => (m.surahs.size === 114 ? t("fullMushaf") : t("selectedSurahs", { n: m.surahs.size }));
};

function MushafSheet({ mushafs, onClose }: { mushafs: Mushaf[]; onClose: () => void }) {
  const { t, sep } = useT();
  const name = useSurahName();
  const availability = useAvailability();
  const play = usePlayRecording();
  const [id, setId] = useState(mushafs[0].id);
  const [query, setQuery] = useState("");
  const active = usePlayer((s) => s.recording?.key);
  const downloads = useLibrary((s) => s.downloads);
  const m = mushafs.find((x) => x.id === id) ?? mushafs[0];
  const all = [...m.surahs].sort((a, b) => a - b).map((s) => recordingOf(m, s));
  const q = normalize(query);
  const shown = all.filter((r) => !q || String(r.surah) === q || normalize(name(r.surah)).includes(q));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={m.reciter} description={[m.riwayaName, m.style, availability(m)].filter(Boolean).join(sep)}>
        <div className="space-y-3">
          {mushafs.length > 1 && <Select aria-label={t("mushaf")} value={m.id} onChange={(e) => setId(e.target.value)}>{mushafs.map((x) => <option key={x.id} value={x.id}>{[x.riwayaName, x.style, availability(x)].filter(Boolean).join(sep)}</option>)}</Select>}
          <SearchInput label={t("searchSurah")} value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul className="divide-y">
            {shown.map((r) => (
              <li key={r.key} className="flex items-center gap-1 py-1">
                <button type="button" onClick={() => { play(all, all.indexOf(r)); onClose(); }} className={cn("flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-start hover:bg-muted", active === r.key && "font-bold text-primary")}>
                  <Play className="size-4 shrink-0" /><span className="w-7 shrink-0 text-muted-foreground tabular-nums">{r.surah}</span><span className="truncate">{name(r.surah)}</span>
                  {r.url in downloads && <Check className="size-4 shrink-0 text-primary" aria-label={t("downloaded")} />}
                </button>
                <RecordingFavorite recording={r} /><DownloadButton recording={r} />
              </li>
            ))}
          </ul>
          {!shown.length && <Empty>{t("noResults")}</Empty>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const GROUPS: [ReciterGroup, TKey][] = [["algeria", "groupAlgeria"], ["warsh", "groupWarsh"], ["calm", "groupCalm"], ["featured", "groupFeatured"]];

export function ReciterLibrary() {
  const { t, lang, pick, dir, sep } = useT();
  const state = useMushafs();
  const availability = useAvailability();
  const [query, setQuery] = useState("");
  const [riwaya, setRiwaya] = useState<Riwaya | "">("");
  const [open, setOpen] = useState<Mushaf[] | null>(null);
  const Go = dir === "rtl" ? ChevronLeft : ChevronRight;
  const q = normalize(query);
  const country = (code?: string) => code && new Intl.DisplayNames(LOCALE[lang], { type: "region" }).of(code);

  const row = (key: string, name: string, mushafs: Mushaf[], place?: string) => {
    const shown = mushafs.filter((m) => !riwaya || m.riwaya === riwaya);
    return (
      <li key={key}>
        <button type="button" disabled={!shown.length} onClick={() => setOpen(shown)} className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-start transition-colors enabled:hover:bg-muted">
          <span className="min-w-0 flex-1">
            <span className={cn("block font-bold", !shown.length && "text-muted-foreground")}>{name}{place && <span className="text-sm font-normal text-muted-foreground">{sep}{place}</span>}</span>
            {shown.length ? shown.map((m) => <span key={m.id} className="block text-sm text-muted-foreground">{m.riwayaName}{sep}{availability(m)}</span>) : <span className="block text-sm text-muted-foreground">{t("noSource")}</span>}
          </span>
          {shown.length > 0 && <Go className="size-5 shrink-0 text-muted-foreground" />}
        </button>
      </li>
    );
  };
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchInput className="flex-1" label={t("searchReciter")} value={query} onChange={(e) => setQuery(e.target.value)} />
        <RiwayaSelect value={riwaya} onChange={setRiwaya} />
      </div>
      {state.error && <p role="status" className="rounded-xl bg-muted p-3 text-sm">{t("libraryOffline")}</p>}
      <Async state={state}>
        {(library) => {
          const byReciter = new Map<string, Mushaf[]>();
          for (const m of library) byReciter.set(m.reciterId, [...(byReciter.get(m.reciterId) ?? []), m]);
          const mushafsOf = (f: FeaturedReciter) => [...(f.source ? byReciter.get(String(f.source)) ?? [] : []), ...(byReciter.get(`x:${f.id}`) ?? [])];
          const wanted = (name: string, list: Mushaf[]) => (!q || normalize(name).replace(/ /g, "").includes(q.replace(/ /g, ""))) && (!riwaya || list.some((m) => m.riwaya === riwaya));
          const featured = new Set(FEATURED.flatMap((f) => [String(f.source), `x:${f.id}`]));
          const rest = [...byReciter].filter(([id, list]) => !featured.has(id) && wanted(list[0].reciter, list));
          const groups = GROUPS.map(([g, title]) => [title, FEATURED.filter((f) => f.group === g && wanted(f.name.join(" "), mushafsOf(f)))] as const).filter(([, l]) => l.length);
          if (!groups.length && !rest.length) return <Empty>{t("noResults")}</Empty>;
          return (
            <>
              {groups.map(([title, list]) => (
                <section key={title}><h2 className="mb-2 text-lg font-bold">{t(title)}</h2>
                  <ul className="divide-y overflow-hidden rounded-xl border bg-card">{list.map((f) => row(f.id, pick(f.name), mushafsOf(f), country(f.country)))}</ul>
                </section>
              ))}
              {rest.length > 0 && (
                <section><h2 className="mb-2 text-lg font-bold">{t("allReciters")} ({rest.length})</h2>
                  <ul className="divide-y overflow-hidden rounded-xl border bg-card">{rest.map(([id, list]) => row(id, list[0].reciter, list))}</ul>
                </section>
              )}
            </>
          );
        }}
      </Async>
      {open && <MushafSheet mushafs={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
