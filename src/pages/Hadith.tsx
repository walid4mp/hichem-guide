import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Async, CopyShare, Empty, ListenButton, Page } from "@/components/common";
import { SpeechControls } from "@/components/SpeechControls";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AQEEDAH, FIQH, FIQH_TOPICS, type Lesson } from "@/data/fiqh";
import { HADITH_BOOKS } from "@/data/hadithBooks";
import { formatSources, GRADES } from "@/data/sources";
import { useLoad } from "@/lib/fetch";
import { type Collection, type Hadith as H, loadCollection, loadSection } from "@/lib/hadith";
import { useT } from "@/lib/i18n";
import { normalize } from "@/lib/utils";

const PAGE = 20;

function HadithCard({ item, collection }: { item: H; collection: Collection }) {
  const { t, lang, pick } = useT();
  const ref = `${t(collection)} ${item.n}`;
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">{ref}</h3>
        {/* Everything in the two Sahihs is sahih. An-Nawawi's selection cites its own source in each hadith. */}
        {collection !== "nawawi" && <span className="text-sm font-semibold text-gold-ink">{pick(GRADES.sahih)}</span>}
      </div>
      <p lang="ar" dir="rtl" className="arabic text-xl">{item.ar}</p>
      {item.tr && <p className="mt-3 max-w-[70ch] whitespace-pre-line text-muted-foreground">{item.tr}</p>}
      <div className="mt-3 flex items-center gap-1">
        <ListenButton id={`hadith:${collection}:${item.id}`} title={ref} text={item.tr ?? item.ar} lang={item.tr ? lang : "ar"} />
        <CopyShare text={`${item.ar}\n${item.tr ? `${item.tr}\n` : ""}(${ref})`} />
      </div>
    </Card>
  );
}

function HadithList({ items, query, collection }: { items: H[]; query: string; collection: Collection }) {
  const { t } = useT();
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [items, query]);
  const q = normalize(query);
  const found = q ? items.filter((h) => String(h.n) === q || normalize(h.ar).includes(q) || (h.tr && normalize(h.tr).includes(q))) : items;
  if (!found.length) return <Empty>{t("noResults")}</Empty>;
  return (
    <div className="space-y-4">
      {found.slice(0, shown).map((h) => <HadithCard key={h.id} item={h} collection={collection} />)}
      {found.length > shown && <Button variant="outline" className="w-full" onClick={() => setShown(shown + PAGE)}>{t("showMore")} ({found.length - shown})</Button>}
    </div>
  );
}

function CollectionView({ collection }: { collection: Collection }) {
  const { t, lang } = useT();
  const [book, setBook] = useState(1);
  const [query, setQuery] = useState("");
  const [whole, setWhole] = useState(collection === "nawawi");
  const books = collection === "nawawi" ? null : HADITH_BOOKS[collection];
  const state = useLoad(`${collection}:${whole ? "all" : book}:${lang}`, () => (whole ? loadCollection(collection, lang) : loadSection(collection, book, lang)));
  return (
    <>
      {books && (
        <Select wrapperClassName="mb-3" aria-label={t("book")} value={whole ? "" : book} onChange={(e) => { setBook(+e.target.value); setWhole(false); }}>
          {whole && <option value="">{t(collection)}</option>}
          {books.map((b) => <option key={b.n} value={b.n}>{b.n}. {lang === "ar" ? b.ar : b.en}</option>)}
        </Select>
      )}
      <SearchInput label={t(books && !whole ? "searchHadith" : "search")} value={query} onChange={(e) => setQuery(e.target.value)} className="mb-3" />
      {!whole && query && <div className="mb-4 flex flex-wrap items-center gap-3"><Button size="sm" variant="outline" onClick={() => setWhole(true)}><Download className="size-4" />{t("searchWhole")}</Button><span className="text-sm text-muted-foreground">{t("searchWholeHint")}</span></div>}
      <Async state={state}>{(items) => <HadithList items={items} query={query} collection={collection} />}</Async>
    </>
  );
}

function LessonCard({ lesson }: { lesson: Lesson }) {
  const { t, lang, pick, sep } = useT();
  const text = lesson.points.map(pick);
  return (
    <Card>
      <h3 className="mb-3 text-lg font-bold">{pick(lesson.title)}</h3>
      <ul className="list-disc space-y-2 ps-5 leading-relaxed marker:text-gold">{text.map((p) => <li key={p}>{p}</li>)}</ul>
      <p className="mt-3 text-sm text-muted-foreground">{t("evidence")}: {formatSources(lesson.sources, pick, sep)}</p>
      <div className="mt-3 flex items-center gap-1"><ListenButton id={`lesson:${lesson.id}`} title={pick(lesson.title)} text={`${pick(lesson.title)}. ${text.join(" ")}`} lang={lang} /><CopyShare text={`${pick(lesson.title)}\n${text.join("\n")}`} /></div>
    </Card>
  );
}

export default function Hadith() {
  const { t, pick } = useT();
  const [params, setParams] = useSearchParams();
  return (
    <Page title={t("hadithFiqh")} action={<SpeechControls />}>
      <Tabs value={params.get("tab") ?? "nawawi"} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
        <TabsList>{(["nawawi", "bukhari", "muslim", "fiqh", "aqeedah"] as const).map((k) => <TabsTrigger key={k} value={k}>{t(k)}</TabsTrigger>)}</TabsList>
        {(["nawawi", "bukhari", "muslim"] as const).map((c) => <TabsContent key={c} value={c}><CollectionView collection={c} /></TabsContent>)}
        <TabsContent value="fiqh">
          <p className="mb-5 rounded-xl bg-muted p-4 text-sm">{t("fiqhNote")}</p>
          <div className="space-y-8">{FIQH_TOPICS.map((topic) => <section key={topic.id}><h2 className="mb-3 text-xl font-bold">{pick(topic.name)}</h2><div className="space-y-4">{FIQH.filter((l) => l.topic === topic.id).map((l) => <LessonCard key={l.id} lesson={l} />)}</div></section>)}</div>
        </TabsContent>
        <TabsContent value="aqeedah"><div className="space-y-4">{AQEEDAH.map((l) => <LessonCard key={l.id} lesson={l} />)}</div></TabsContent>
      </Tabs>
    </Page>
  );
}
