import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Async, CopyShare, Empty, ListenButton, Page } from "@/components/common";
import { SpeechControls } from "@/components/SpeechControls";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSurahName, VersePassage } from "@/components/VersePassage";
import { ASBAB, type Asbab } from "@/data/asbab";
import { formatSources } from "@/data/sources";
import { SURAHS } from "@/data/surahs";
import { useLoad } from "@/lib/fetch";
import { useT } from "@/lib/i18n";
import { loadTafsir, loadWahidi, TAFSIRS } from "@/lib/tafsir";
import { normalize } from "@/lib/utils";

const clamp = (n: number, max: number) => (Number.isInteger(n) && n >= 1 ? Math.min(n, max) : 1);

function LongText({ paragraphs, lang }: { paragraphs: string[]; lang: "ar" | "en" }) {
  const { t } = useT();
  const [all, setAll] = useState(false);
  const shown = all ? paragraphs : paragraphs.slice(0, 8);
  return (
    <>
      <div lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className={lang === "ar" ? "arabic space-y-3 text-lg" : "max-w-[70ch] space-y-3"}>{shown.map((p, i) => <p key={i}>{p}</p>)}</div>
      {!all && paragraphs.length > 8 && <Button variant="outline" className="mt-4" onClick={() => setAll(true)}>{t("showMore")}</Button>}
    </>
  );
}

function VerseTafsir({ surah, ayah }: { surah: number; ayah: number }) {
  const { t, lang, pick, sep } = useT();
  const name = useSurahName();
  const [bookId, setBookId] = useState(lang === "ar" ? "muyassar" : "ibn-kathir-en");
  const book = TAFSIRS.find((b) => b.id === bookId)!;
  const ref = `${name(surah)} ${ayah}`;
  const tafsir = useLoad(`${bookId}:${surah}:${ayah}`, () => loadTafsir(book, surah, ayah));
  const wahidi = useLoad(`wahidi:${surah}:${ayah}`, () => loadWahidi(surah, ayah));
  const curated = ASBAB.filter((a) => a.surah === surah && ayah >= a.from && ayah <= a.to);
  return (
    <div className="space-y-6">
      <VersePassage surah={surah} from={ayah} to={ayah} />
      <Card>
        <div role="group" aria-label={t("tafsir")} className="scroll-strip mb-3">
          {TAFSIRS.map((b) => <Button key={b.id} size="sm" variant={b.id === bookId ? "default" : "outline"} aria-pressed={b.id === bookId} onClick={() => setBookId(b.id)}>{pick(b.name)}</Button>)}
        </div>
        {lang === "fr" && book.lang === "ar" && <p className="mb-3 text-sm text-muted-foreground">{t("tafsirArabicOnly")}</p>}
        <Async state={tafsir} lines={3}>
          {(p) => (
            <>
              <div className="mb-3 flex items-center gap-1"><ListenButton id={`tafsir:${bookId}:${surah}:${ayah}`} title={`${pick(book.name)}${sep}${ref}`} text={p.join(". ")} lang={book.lang} /><CopyShare text={`${p.join("\n")}\n${pick(book.name)}${sep}${ref}`} /></div>
              <LongText key={`${bookId}${surah}:${ayah}`} paragraphs={p} lang={book.lang} />
            </>
          )}
        </Async>
      </Card>
      <section>
        <h2 className="mb-3 text-xl font-bold">{t("asbab")}</h2>
        <div className="space-y-3">
          {curated.map((a) => <AsbabCard key={a.id} item={a} verses={false} />)}
          <Card>
            <h3 className="mb-2 font-bold">{t("wahidi")}</h3>
            <Async state={wahidi} lines={2}>
              {(p) => p.length ? (
                <><div className="mb-3"><ListenButton id={`wahidi:${surah}:${ayah}`} title={`Al-Wahidi, ${ref}`} text={p.join(". ")} lang="en" /></div><LongText key={`${surah}:${ayah}`} paragraphs={p} lang="en" /></>
              ) : <p className="text-muted-foreground">{t("noWahidi")}</p>}
            </Async>
          </Card>
        </div>
      </section>
    </div>
  );
}

function AsbabCard({ item, verses = true }: { item: Asbab; verses?: boolean }) {
  const { t, lang, pick, sep } = useT();
  const name = useSurahName();
  const [open, setOpen] = useState(false);
  const ref = `${name(item.surah)} ${item.from === item.to ? item.from : `${item.from}-${item.to}`}`;
  return (
    <Card>
      <h3 className="text-lg font-bold">{pick(item.title)}</h3>
      <p className="mb-2 text-sm font-semibold text-gold-ink">{ref}</p>
      <p className="max-w-[70ch] leading-loose">{pick(item.body)}</p>
      <p className="mt-2 text-sm text-muted-foreground">{t("source")}: {formatSources(item.sources, pick, sep)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-1">
        <ListenButton id={`asbab:${item.id}`} title={pick(item.title)} text={`${pick(item.title)}. ${pick(item.body)}`} lang={lang} />
        {verses && <Button variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>{t("fromQuran")}</Button>}
        <CopyShare text={`${pick(item.title)}\n${pick(item.body)}\n${ref}`} />
      </div>
      {open && <div className="mt-4"><VersePassage surah={item.surah} from={item.from} to={item.to} /></div>}
    </Card>
  );
}

export default function Tafsir() {
  const { t, lang } = useT();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const name = useSurahName();
  const surah = clamp(Number(params.get("s")), 114);
  const ayah = clamp(Number(params.get("a")), SURAHS[surah - 1].verses);
  const go = (s: number, a: number) => setParams({ s: String(s), a: String(a) }, { replace: true });
  const q = normalize(query);
  const found = ASBAB.filter((a) => !q || normalize(`${a.title.join(" ")} ${a.body.join(" ")} ${name(a.surah)} ${SURAHS[a.surah - 1].latin}`).includes(q)).sort((a, b) => a.surah - b.surah || a.from - b.from);
  return (
    <Page title={t("tafsirAsbab")} action={<SpeechControls />}>
      <Tabs value={params.get("tab") === "asbab" ? "asbab" : "tafsir"} onValueChange={(tab) => setParams(tab === "asbab" ? { tab } : {}, { replace: true })}>
        <TabsList><TabsTrigger value="tafsir">{t("tafsir")}</TabsTrigger><TabsTrigger value="asbab">{t("asbab")}</TabsTrigger></TabsList>
        <TabsContent value="tafsir">
          <div role="group" aria-label={t("chooseVerse")} className="mb-5 grid grid-cols-[1fr_7rem] gap-2">
            <Select aria-label={t("surah")} value={surah} onChange={(e) => go(+e.target.value, 1)}>{SURAHS.map((s) => <option key={s.n} value={s.n}>{s.n}. {lang === "ar" ? s.ar : s.latin}</option>)}</Select>
            <Select aria-label={t("ayah")} value={ayah} onChange={(e) => go(surah, +e.target.value)}>{Array.from({ length: SURAHS[surah - 1].verses }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</Select>
          </div>
          <VerseTafsir surah={surah} ayah={ayah} />
          <div className="mt-6 flex justify-between">
            <Button variant="outline" disabled={ayah === 1} onClick={() => go(surah, ayah - 1)}>{t("previous")}</Button>
            <Button variant="outline" disabled={ayah === SURAHS[surah - 1].verses} onClick={() => go(surah, ayah + 1)}>{t("next")}</Button>
          </div>
        </TabsContent>
        <TabsContent value="asbab">
          <SearchInput label={t("searchAsbab")} value={query} onChange={(e) => setQuery(e.target.value)} className="mb-4" />
          <div className="space-y-4">{found.length ? found.map((a) => <AsbabCard key={a.id} item={a} />) : <Empty>{t("noResults")}</Empty>}</div>
        </TabsContent>
      </Tabs>
    </Page>
  );
}
