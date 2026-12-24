import { Play } from "lucide-react";
import { SURAHS } from "@/data/surahs";
import { useLoad } from "@/lib/fetch";
import { useT } from "@/lib/i18n";
import { defaultTranslation, loadRange, verseTrack } from "@/lib/quran";
import { usePlayer } from "@/store/player";
import { useSettings } from "@/store/settings";
import { Async, CopyShare } from "./common";
import { Button } from "./ui/button";

export function useSurahName() {
  const { t, lang } = useT();
  return (n: number) => `${t("surah")} ${lang === "ar" ? SURAHS[n - 1].ar : SURAHS[n - 1].latin}`;
}

/** A quoted passage with translation and recitation. Verses are recited by a person, never by text-to-speech. */
export function VersePassage({ surah, from, to }: { surah: number; from: number; to: number }) {
  const { t, lang } = useT();
  const name = useSurahName();
  const reciter = useSettings((s) => s.reciter);
  const tr = defaultTranslation(lang);
  const state = useLoad(`${surah}:${from}-${to}:${tr}`, () => loadRange(surah, from, to, tr));
  const ref = `${name(surah)} ${from === to ? from : `${from}-${to}`}`;
  return (
    <figure className="rounded-xl border-s-4 border-gold bg-muted/60 p-4">
      <Async state={state} lines={2}>
        {(verses) => {
          const text = verses.map((v) => `${v.text} ﴿${v.ayah}﴾`).join(" ");
          return (
            <>
              <blockquote>
                <p lang="ar" dir="rtl" className="quran text-xl sm:text-2xl">{text}</p>
                {tr && <p className="mt-3 text-muted-foreground">{verses.map((v) => v.translation).join(" ")}</p>}
              </blockquote>
              <figcaption className="mt-3 flex flex-wrap items-center gap-1">
                <span className="me-auto font-semibold">{ref}</span>
                <Button variant="outline" size="sm" onClick={() => usePlayer.getState().playTracks(ref, verses.map((v) => verseTrack(reciter, surah, v.ayah, `${t("ayah")} ${v.ayah}`)))}><Play className="size-4" />{t("play")}</Button>
                <CopyShare text={`${text}\n${ref}`} />
              </figcaption>
            </>
          );
        }}
      </Async>
    </figure>
  );
}
