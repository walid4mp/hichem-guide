import { Bookmark, BookText, ChevronLeft, ChevronRight, Minus, MoonStar, Play, Plus, Settings2, X } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Async, CopyShare, Khatam } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { SettingRow } from "@/components/ui/misc";
import { useMushafs } from "@/components/ReciterLibrary";
import { useSurahName } from "@/components/VersePassage";
import { SURAHS } from "@/data/surahs";
import { useLoad } from "@/lib/fetch";
import { useT, verseCount } from "@/lib/i18n";
import { defaultTranslation, loadVerses, recordingOf, recordingTrack, RECITERS, type Scope, TRANSLATIONS, type Verse, verseTrack } from "@/lib/quran";
import { cn } from "@/lib/utils";
import { usePlayer } from "@/store/player";
import { useProgress } from "@/store/progress";
import { useSettings } from "@/store/settings";
import { useFocusMode } from "@/store/ui";

/** Marks a font lacks fall back to Amiri Quran. */
const FONTS = { uthmani: undefined, amiri: "Amiri, 'Amiri Quran'", cairo: "'Cairo Variable', 'Amiri Quran'" };
const LIMITS: Record<Scope, number> = { surah: 114, juz: 30, hizb: 60 };

function ReciterSelect({ id }: { id?: string }) {
  const { t, pick } = useT();
  const { reciter, set } = useSettings();
  return <Select id={id} aria-label={t("reciter")} value={reciter} onChange={(e) => set({ reciter: e.target.value })}>{RECITERS.map((r) => <option key={r.id} value={r.id}>{pick(r.name)}</option>)}</Select>;
}

function ReaderSettings({ surah }: { surah: number | null }) {
  const { t, lang, sep } = useT();
  const { quranSize, quranFont, translation, set } = useSettings();
  const [open, setOpen] = useState(false);
  const [libId, setLibId] = useState("");
  const name = useSurahName();
  const library = useMushafs(open && !!surah);
  const available = library.data?.filter((r) => surah && r.surahs.has(surah)) ?? [];
  const chosen = available.find((r) => r.id === libId) ?? available[0];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="icon" aria-label={t("settings")}><Settings2 className="size-5" /></Button></DialogTrigger>
      <DialogContent title={t("settings")}>
        <div className="space-y-5">
          <SettingRow label={t("fontSize")}>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="iconSm" aria-label={`${t("fontSize")} −`} disabled={quranSize <= 20} onClick={() => set({ quranSize: quranSize - 4 })}><Minus className="size-4" /></Button>
              <span className="w-8 text-center tabular-nums">{quranSize}</span>
              <Button variant="outline" size="iconSm" aria-label={`${t("fontSize")} +`} disabled={quranSize >= 48} onClick={() => set({ quranSize: quranSize + 4 })}><Plus className="size-4" /></Button>
            </div>
          </SettingRow>
          <label className="block space-y-2"><span className="font-semibold">{t("quranFont")}</span>
            <Select value={quranFont} onChange={(e) => set({ quranFont: e.target.value as typeof quranFont })}><option value="uthmani">{t("fontUthmani")}</option><option value="amiri">{t("fontAmiri")}</option><option value="cairo">{t("fontCairo")}</option></Select>
          </label>
          <label className="block space-y-2"><span className="font-semibold">{t("translation")}</span>
            <Select value={translation ?? defaultTranslation(lang)} onChange={(e) => set({ translation: e.target.value })}>
              <option value="">{t("noTranslation")}</option>{TRANSLATIONS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </Select>
          </label>
          <div className="space-y-2"><div className="font-semibold">{t("verseSync")}</div><ReciterSelect /></div>
          {surah && (
            <div className="space-y-2">
              <div className="font-semibold">{t("fullSurah")}</div>
              <p className="text-sm text-muted-foreground">{t("fullSurahHint")}</p>
              <Async state={library} lines={1}>
                {() => chosen ? (
                  <div className="flex gap-2">
                    <Select wrapperClassName="flex-1" aria-label={t("reciter")} value={chosen.id} onChange={(e) => setLibId(e.target.value)}>{available.map((r) => <option key={r.id} value={r.id}>{r.reciter}{sep}{r.riwayaName}</option>)}</Select>
                    <Button onClick={() => { usePlayer.getState().playTracks(name(surah), [recordingTrack(recordingOf(chosen, surah), sep)]); setOpen(false); }}><Play className="size-4" />{t("play")}</Button>
                  </div>
                ) : <p>{t("noResults")}</p>}
              </Async>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function VerseRow({ verse, onPlay }: { verse: Verse; onPlay: () => void }) {
  const { t } = useT();
  const { quranSize: size, quranFont } = useSettings();
  const key = `${verse.surah}:${verse.ayah}`;
  const active = usePlayer((s) => s.activeKey === key);
  const saved = useProgress((s) => s.bookmark?.surah === verse.surah && s.bookmark.ayah === verse.ayah);
  return (
    <li id={verse.ayah === 0 ? undefined : `v${verse.surah}-${verse.ayah}`} className={cn("scroll-mt-20 px-3 py-4 transition-colors sm:px-5", active && "bg-accent")} aria-current={active || undefined}>
      <p lang="ar" dir="rtl" className="quran" style={{ fontSize: size, fontFamily: FONTS[quranFont] }}>
        {verse.text} <Khatam className="align-middle font-sans leading-none">{verse.ayah}</Khatam>
      </p>
      {verse.translation && <p dir="auto" className="mt-2 max-w-[70ch] text-muted-foreground">{verse.translation}</p>}
      <div className="mt-2 flex gap-1">
        <Button variant="ghost" size="iconSm" aria-label={`${t("play")} ${verse.ayah}`} onClick={onPlay}><Play className="size-4" /></Button>
        <Button asChild variant="ghost" size="iconSm"><Link aria-label={t("openTafsir")} to={`/tafsir?s=${verse.surah}&a=${verse.ayah}`}><BookText className="size-4" /></Link></Button>
        <Button variant="ghost" size="iconSm" aria-label={t("bookmark")} aria-pressed={saved} onClick={() => { useProgress.getState().setBookmark(verse.surah, verse.ayah); toast.success(t("bookmarked")); }}><Bookmark className={cn("size-4", saved && "fill-gold text-gold")} /></Button>
        <CopyShare text={`${verse.text} ﴿${key}﴾${verse.translation ? `\n${verse.translation}` : ""}`} />
      </div>
    </li>
  );
}

export default function Reader() {
  const { scope, n: raw } = useParams();
  const n = Number(raw);
  if (!scope || !(scope in LIMITS) || !Number.isInteger(n) || n < 1 || n > LIMITS[scope as Scope]) return <Navigate to="/quran" replace />;
  return <ReaderView key={`${scope}${n}`} scope={scope as Scope} n={n} />;
}

function ReaderView({ scope, n }: { scope: Scope; n: number }) {
  const { t, lang, dir, sep } = useT();
  const { reciter, translation } = useSettings();
  const surahName = useSurahName();
  const { hash } = useLocation();
  const tr = translation ?? defaultTranslation(lang);
  const state = useLoad(`${scope}:${n}:${tr}`, () => loadVerses(scope, n, tr));
  const verses = state.data;
  const activeKey = usePlayer((s) => (s.mode === "audio" ? s.activeKey : null));
  const title = scope === "surah" ? surahName(n) : `${t(scope)} ${n}`;

  useEffect(() => { useProgress.getState().markSurahOpened(); }, []);
  // Resume bookmark: links look like /quran/surah/2#v255.
  useEffect(() => {
    if (verses && hash) document.getElementById(`v${n}-${hash.slice(2)}`)?.scrollIntoView({ block: "center" });
  }, [verses, hash, n]);
  useEffect(() => {
    if (activeKey) document.getElementById(`v${activeKey.replace(":", "-")}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeKey]);

  const focus = useFocusMode((s) => s.on);
  const { setOn } = useFocusMode.getState();
  // The screen stays on while reading quietly. Phones release the lock when the app is hidden, so it is taken again on return.
  useEffect(() => {
    if (!focus || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let live = true;
    const take = () => { if (document.visibilityState === "visible") navigator.wakeLock.request("screen").then((l) => { if (live) lock = l; else void l.release(); }, () => {}); };
    take();
    document.addEventListener("visibilitychange", take);
    return () => { live = false; document.removeEventListener("visibilitychange", take); void lock?.release(); };
  }, [focus]);
  // Remembers the verse at the top of the screen, so reading resumes there without a bookmark.
  useEffect(() => {
    if (!verses) return;
    let timer: ReturnType<typeof setTimeout>;
    const save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const top = verses.find((v) => (document.getElementById(`v${v.surah}-${v.ayah}`)?.getBoundingClientRect().bottom ?? 0) > 120);
        if (top) useProgress.getState().setLast(top.surah, top.ayah);
      }, 400);
    };
    addEventListener("scroll", save, { passive: true });
    return () => { clearTimeout(timer); removeEventListener("scroll", save); };
  }, [verses]);

  const play = (from: number) => {
    if (!verses) return;
    usePlayer.getState().playTracks(title, verses.map((v) => verseTrack(reciter, v.surah, v.ayah, `${surahName(v.surah)}${sep}${t("ayah")} ${v.ayah}`)), from);
  };
  const Prev = dir === "rtl" ? ChevronRight : ChevronLeft;
  const Next = dir === "rtl" ? ChevronLeft : ChevronRight;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-2">
        <Button asChild variant="ghost" size="icon"><Link to={`/quran?tab=${scope}`} aria-label={t("back")}><Prev className="size-5" /></Link></Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold">{title}</h1>
          {scope === "surah" && <p className="truncate text-sm text-muted-foreground">{t(SURAHS[n - 1].meccan ? "meccan" : "medinan")}{sep}{verseCount(SURAHS[n - 1].verses, lang)}</p>}
        </div>
        <Button variant="outline" size="icon" aria-label={t(focus ? "exitFocus" : "focusMode")} aria-pressed={focus} onClick={() => setOn(!focus)}>{focus ? <X className="size-5" /> : <MoonStar className="size-5" />}</Button>
        <ReaderSettings surah={scope === "surah" ? n : null} />
      </div>
      <div className={cn("mb-5 flex flex-col gap-2 sm:flex-row", focus && "hidden")}>
        <div className="min-w-0 flex-1"><ReciterSelect /></div>
        <Button disabled={!verses} onClick={() => play(0)}><Play className="size-4" />{t("playAll")}</Button>
      </div>
      <Async state={state}>
        {(list) => (
          <ol className="divide-y rounded-2xl border bg-card p-1 sm:p-3">
            {list.map((v, i) => (
              <Fragment key={`${v.surah}:${v.ayah}`}>
                {v.ayah === 1 && (
                  <li className="py-5 text-center">
                    {scope !== "surah" && <div className="mb-2 text-lg font-bold">{surahName(v.surah)}</div>}
                    {v.surah !== 1 && v.surah !== 9 && <p lang="ar" dir="rtl" className="quran text-2xl">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>}
                  </li>
                )}
                <VerseRow verse={v} onPlay={() => play(i)} />
              </Fragment>
            ))}
          </ol>
        )}
      </Async>
      <nav className="mt-6 flex justify-between gap-3">
        {n > 1 ? <Button asChild variant="outline"><Link to={`/quran/${scope}/${n - 1}`}><Prev className="size-4" />{t("previous")}</Link></Button> : <span />}
        {n < LIMITS[scope] && <Button asChild variant="outline"><Link to={`/quran/${scope}/${n + 1}`}>{t("next")}<Next className="size-4" /></Link></Button>}
      </nav>
    </div>
  );
}
