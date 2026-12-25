import { Link } from "react-router-dom";
import { WARSH_HAFS } from "@/data/reciters";
import { useT } from "@/lib/i18n";
import { useSurahName } from "./VersePassage";

export function WarshHafs() {
  const { t, pick } = useT();
  const name = useSurahName();
  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-muted p-4 text-sm">{t("warshIntro")}</p>
      <ul className="divide-y overflow-hidden rounded-xl border bg-card">
        {WARSH_HAFS.map((d) => (
          <li key={`${d.surah}:${d.ayah}`} className="space-y-3 p-4">
            <Link to={`/quran/surah/${d.surah}#v${d.ayah}`} className="font-bold text-primary hover:underline">{name(d.surah)} {d.ayah}</Link>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(["hafs", "warsh"] as const).map((k) => <div key={k} className="rounded-lg bg-muted/60 p-3"><dt className="text-sm text-muted-foreground">{t(k)}</dt><dd lang="ar" dir="rtl" className="quran text-2xl">{d[k]}</dd></div>)}
            </dl>
            <p className="text-sm">{pick(d.note)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
