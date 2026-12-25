import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Async, CopyShare, Empty, ListenButton, Page } from "@/components/common";
import { GradingBadge } from "@/components/Grading";
import { SpeechControls } from "@/components/SpeechControls";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AQEEDAH, FIQH, FIQH_TOPICS, type Lesson } from "@/data/fiqh";
import { HADITH_BOOKS } from "@/data/hadithBooks";
import { formatSources } from "@/data/sources";
import type { HadithRow } from "@/lib/content";
import { translate } from "@/lib/i18n";
import { usePublic } from "@/store/content";
import { useLoad } from "@/lib/fetch";
import { type Collection, type Hadith as H, loadCollection, loadSection } from "@/lib/hadith";
import { useT } from "@/lib/i18n";
import { normalize } from "@/lib/utils";

const PAGE = 20;

function HadithCard({ item, collection }: { item: H; collection: Collection }) {
  const { t, lang } = useT();
  const ref = `${t(collection)} ${item.n}`;
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">{ref}</h3>
        {/* Everything in the two Sahihs is sahih. An-Nawawi's selection cites its own source in each hadith. */}
        <GradingBadge info={{
          text: item.ar, target: `hadith:${collection}:${item.id}`, dorar: "needs_review", book: ref,
          ...(collection === "nawawi" ? { status: "unverified", notes: [translate("ar", "nawawiNote"), translate("en", "nawawiNote"), translate("fr", "nawawiNote")] } : { status: "sahih", sources: [[collection, item.n]] }),
        }} />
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

/** Hadiths checked and published by the admins, each with its full grading record. */
function ReviewedHadiths() {
  const { t, sep } = useT();
  const hadiths = usePublic((s) => s.hadiths);
  const [query, setQuery] = useState("");
  const q = normalize(query);
  const found = hadiths.filter((h) => !q || normalize([h.text_ar, h.primary_book, h.book_ref, h.narrator_companion].join(" ")).includes(q));
  if (!hadiths.length) return <Empty>{t("noReviewed")}</Empty>;
  return (
    <div className="space-y-4">
      <SearchInput label={t("search")} value={query} onChange={(e) => setQuery(e.target.value)} />
      {!found.length && <Empty>{t("noResults")}</Empty>}
      {found.map((h) => <ReviewedCard key={h.id} h={h} sep={sep} />)}
    </div>
  );
}
export function ReviewedCard({ h, sep }: { h: HadithRow; sep: string }) {
  const { t } = useT();
  const book = [h.primary_book, h.book_ref].filter(Boolean).join(sep);
  const weak = h.grading_status === "daif" || h.grading_status === "mawdu";
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{book}</h3>
        <GradingBadge info={{ text: h.text_ar, status: h.grading_status, book, narrator: h.narrator_companion, verifier: h.verifier_name, dorar: h.dorar_status, dorarUrl: h.dorar_source_url, notes: h.dorar_notes, target: `reviewed:${h.id}` }} />
      </div>
      {weak && <p className="mb-2 text-sm font-semibold text-destructive">{t(h.grading_status === "daif" ? "weakWarning" : "mawduWarning")}</p>}
      <p lang="ar" dir="rtl" className="arabic text-xl">{h.text_ar}</p>
      <div className="mt-3 flex items-center gap-1"><ListenButton id={`reviewed:${h.id}`} title={book} text={h.text_ar} lang="ar" />
        {/* A shared weak hadith must carry its warning with it. */}
        <CopyShare text={`${h.text_ar}\n(${book}${sep}${t(h.grading_status === "sahih" || h.grading_status === "hasan" ? "reviewed" : h.grading_status)})`} /></div>
    </Card>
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
        <TabsList>{(["nawawi", "bukhari", "muslim", "reviewed", "fiqh", "aqeedah"] as const).map((k) => <TabsTrigger key={k} value={k}>{t(k)}</TabsTrigger>)}</TabsList>
        {(["nawawi", "bukhari", "muslim"] as const).map((c) => <TabsContent key={c} value={c}><CollectionView collection={c} /></TabsContent>)}
        <TabsContent value="reviewed"><ReviewedHadiths /></TabsContent>
        <TabsContent value="fiqh">
          <p className="mb-5 rounded-xl bg-muted p-4 text-sm">{t("fiqhNote")}</p>
          <div className="space-y-8">{FIQH_TOPICS.map((topic) => <section key={topic.id}><h2 className="mb-3 text-xl font-bold">{pick(topic.name)}</h2><div className="space-y-4">{FIQH.filter((l) => l.topic === topic.id).map((l) => <LessonCard key={l.id} lesson={l} />)}</div></section>)}</div>
        </TabsContent>
        <TabsContent value="aqeedah"><div className="space-y-4">{AQEEDAH.map((l) => <LessonCard key={l.id} lesson={l} />)}</div></TabsContent>
      </Tabs>
    </Page>
  );
}
