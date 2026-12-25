import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Empty, Khatam, Page } from "@/components/common";
import { Listening } from "@/components/Listening";
import { ReciterLibrary } from "@/components/ReciterLibrary";
import { WarshHafs } from "@/components/WarshHafs";
import { SearchInput } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SURAHS } from "@/data/surahs";
import { useT, verseCount } from "@/lib/i18n";
import { normalize } from "@/lib/utils";

export default function Quran() {
  const { t, lang, sep } = useT();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const q = normalize(query);
  const found = SURAHS.filter((s) => !q || normalize(s.ar).includes(q) || normalize(s.latin).replace(/[-' ]/g, "").includes(q.replace(/[-' ]/g, "")) || String(s.n) === q);
  const grid = (scope: "juz" | "hizb", count: number) => (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <Link key={i} to={`/quran/${scope}/${i + 1}`} className="rounded-xl border bg-card px-2 py-4 text-center transition-colors hover:border-primary">
          <span className="block text-2xl font-bold tabular-nums">{i + 1}</span><span className="text-sm text-muted-foreground">{t(scope)}</span>
        </Link>
      ))}
    </div>
  );
  return (
    <Page title={t("quran")} wide>
      <Tabs value={params.get("tab") ?? "surah"} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
        <TabsList>
          <TabsTrigger value="surah">{t("surahs")} (114)</TabsTrigger>
          <TabsTrigger value="juz">{t("juz")} (30)</TabsTrigger>
          <TabsTrigger value="hizb">{t("hizb")} (60)</TabsTrigger>
          <TabsTrigger value="reciters">{t("reciters")}</TabsTrigger>
          <TabsTrigger value="listening">{t("myListening")}</TabsTrigger>
          <TabsTrigger value="warsh">{t("warshHafs")}</TabsTrigger>
        </TabsList>
        <TabsContent value="surah">
          <SearchInput label={t("searchSurah")} value={query} onChange={(e) => setQuery(e.target.value)} className="mb-4" />
          {!found.length && <Empty>{t("noResults")}</Empty>}
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {found.map((s) => (
              <li key={s.n}>
                <Link to={`/quran/surah/${s.n}`} className="flex min-h-18 items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary">
                  <Khatam>{s.n}</Khatam>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{lang === "ar" ? `سورة ${s.ar}` : s.latin}</span>
                    <span className="block truncate text-sm text-muted-foreground">{t(s.meccan ? "meccan" : "medinan")}{sep}{verseCount(s.verses, lang)}</span>
                  </span>
                  {lang !== "ar" && <span lang="ar" className="arabic shrink-0 text-xl">{s.ar}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="juz">{grid("juz", 30)}</TabsContent>
        <TabsContent value="hizb">{grid("hizb", 60)}</TabsContent>
        <TabsContent value="reciters"><ReciterLibrary /></TabsContent>
        <TabsContent value="listening"><Listening /></TabsContent>
        <TabsContent value="warsh"><WarshHafs /></TabsContent>
      </Tabs>
    </Page>
  );
}
