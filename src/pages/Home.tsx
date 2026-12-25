import { Bookmark, BookHeart, BookOpen, BookText, ChevronLeft, ChevronRight, HandHeart, Landmark, ScrollText, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { PrayerArc } from "@/components/PrayerArc";
import { useSurahName, VersePassage } from "@/components/VersePassage";
import { SURAHS } from "@/data/surahs";
import { VERSES_OF_DAY } from "@/data/quotes";
import { useNow } from "@/hooks/useNow";
import { usePrayerWeek } from "@/hooks/usePrayer";
import { clock } from "@/lib/dates";
import { type TKey, useT } from "@/lib/i18n";
import { formatCountdown, nextPrayer, PRAYERS } from "@/lib/prayer";
import { cn } from "@/lib/utils";
import { useProgress } from "@/store/progress";

export function PrayerHero() {
  const { t } = useT();
  const { place, days } = usePrayerWeek();
  const now = useNow();
  const next = days && nextPrayer(days, now);
  return (
    <section className="zellige overflow-hidden rounded-2xl bg-emerald-deep text-white">
      <div className="px-5 pt-5 sm:px-8 sm:pt-7">
        {next ? (
          <>
            <p className="text-white/80">{t("nextPrayer")}</p>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6">
              <h2 className="text-4xl font-extrabold sm:text-5xl">{t(next.name)} <bdi className="text-2xl font-semibold text-white/80 tabular-nums">{clock(next.at, place.tz)}</bdi></h2>
              <p role="timer" className="text-2xl font-bold text-[#f0b34a] tabular-nums sm:text-3xl">{t("in")} <bdi>{formatCountdown(next.at.getTime() - now.getTime())}</bdi></p>
            </div>
          </>
        ) : <div className="h-24 animate-pulse rounded-xl bg-white/10" />}
      </div>
      <div className="mt-2 px-2 sm:px-6">{days ? <PrayerArc day={days[0]} now={now} /> : <div className="aspect-[4/1]" />}</div>
      {days && (
        <ol className="grid grid-cols-5 border-t border-white/15 text-center">
          {PRAYERS.map((name) => {
            const active = next?.name === name && next.at.getTime() === days[0].times[name].getTime();
            return (
              <li key={name} className={cn("min-w-0 px-1 py-3", active && "bg-white/12")}>
                <div className={cn("truncate text-xs sm:text-sm", active ? "font-bold text-[#f0b34a]" : "text-white/80")}>{t(name)}</div>
                <div className="font-bold tabular-nums">{clock(days[0].times[name], place.tz)}</div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

const LINKS: { to: string; key: TKey; icon: typeof Landmark }[] = [
  { to: "/tafsir", key: "tafsirAsbab", icon: BookText }, { to: "/stories", key: "stories", icon: BookHeart },
  { to: "/hadith", key: "hadithFiqh", icon: ScrollText }, { to: "/worship", key: "worship", icon: Trophy },
];

export default function Home() {
  const { t, dir, sep } = useT();
  const name = useSurahName();
  // Reading resumes where it last stopped. A bookmark set by hand elsewhere keeps its own link.
  const { last, bookmark: marked } = useProgress();
  const bookmark = last ?? marked;
  const Go = dir === "rtl" ? ChevronLeft : ChevronRight;
  const hour = new Date().getHours();
  const when = hour >= 4 && hour < 12 ? "morning" : hour >= 15 && hour < 21 ? "evening" : hour >= 21 || hour < 4 ? "sleep" : "prophetic";
  const verse = VERSES_OF_DAY[Math.floor(Date.now() / 86400000) % VERSES_OF_DAY.length];
  const row = "flex min-h-20 min-w-0 items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary";
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <AnnouncementBanner />
      <h1 className="sr-only">{t("appName")}</h1>
      <PrayerHero />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link to={bookmark ? `/quran/surah/${bookmark.surah}#v${bookmark.ayah}` : "/quran/surah/1"} className={row}>
          <BookOpen className="size-14 shrink-0 rounded-lg bg-muted p-3.5 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{bookmark ? t("continueReading") : t("startReading")}</span>
            {bookmark && <span className="block truncate text-muted-foreground">{name(bookmark.surah)}{sep}{t("ayah")} {bookmark.ayah} / {SURAHS[bookmark.surah - 1].verses}</span>}
          </span>
          <Go className="size-5 shrink-0" />
        </Link>
        {marked && last && (marked.surah !== last.surah || marked.ayah !== last.ayah) && (
          <Link to={`/quran/surah/${marked.surah}#v${marked.ayah}`} className="flex min-h-11 items-center gap-2 px-1 font-semibold text-primary sm:order-last"><Bookmark className="size-4 fill-gold text-gold" />{t("bookmark")}: {name(marked.surah)} {marked.ayah}</Link>
        )}
        <Link to={`/adhkar?c=${when}`} className={row}>
          <HandHeart className="size-14 shrink-0 rounded-lg bg-muted p-3.5 text-primary" />
          <span className="min-w-0 flex-1 font-bold">{t("todaysAdhkar")}</span>
          <Go className="size-5 shrink-0" />
        </Link>
      </div>
      <section>
        <h2 className="mb-3 text-xl font-bold">{t("verseOfDay")}</h2>
        <VersePassage surah={verse[0]} from={verse[1]} to={verse[1]} />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">{t("explore")}</h2>
        <ul className="divide-y rounded-xl border bg-card">
          {LINKS.map(({ to, key, icon: Icon }) => (
            <li key={to}><Link to={to} className="flex min-h-16 items-center gap-4 px-4 hover:bg-accent"><Icon className="size-6 shrink-0 text-primary" /><span className="flex-1 font-semibold">{t(key)}</span><Go className="size-5" /></Link></li>
          ))}
        </ul>
      </section>
    </div>
  );
}
