import { Check, Lock, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Async, CopyShare, Khatam, Page } from "@/components/common";
import { Zakat } from "@/components/Zakat";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Card, Progress } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { QUIZ } from "@/data/quiz";
import { QUOTES } from "@/data/quotes";
import { formatSources } from "@/data/sources";
import { STORIES } from "@/data/stories";
import type { L3 } from "@/data/types";
import type { QuizItem, QuizResult } from "@/lib/backend";
import { useLoad } from "@/lib/fetch";
import { useT } from "@/lib/i18n";
import { cn, dayKey } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import { usePublic } from "@/store/content";
import { streak, useProgress, wirdTarget } from "@/store/progress";

function Khatma() {
  const { t } = useT();
  const { khatma, khatmasDone, toggleJuz, newKhatma, wird, setWird } = useProgress();
  const upTo = wird && wirdTarget(wird);
  const full = khatma.length === 30;
  return (
    <Card>
      <div className="mb-2 flex items-baseline justify-between gap-3"><h2 className="text-lg font-bold">{t("khatmaProgress", { n: khatma.length })}</h2><span className="text-sm text-muted-foreground">{t("khatmas")}: {khatmasDone}</span></div>
      <Progress value={khatma.length / 30} label={t("khatma")} className="mb-5" />
      <div className="mb-5 space-y-2 rounded-xl border p-3">
        <label className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{t("wirdPlan")}</span>
          <Select wrapperClassName="w-36" value={wird?.days ?? ""} onChange={(e) => setWird(+e.target.value || null)}><option value="">{t("wirdNone")}</option>{[10, 15, 30, 60, 90].map((n) => <option key={n} value={n}>{t("days", { n })}</option>)}</Select>
        </label>
        {upTo && <p role="status">{khatma.length >= upTo ? <span className="inline-flex items-center gap-1 font-bold text-primary"><Check className="size-4" />{t("wirdOnTrack")}</span> : t("wirdToday", { n: upTo })}</p>}
      </div>
      {full && <div className="mb-5 rounded-xl bg-accent p-4 text-center"><p className="mb-3 font-bold">{t("khatmaDone")}</p><Button onClick={newKhatma}>{t("newKhatma")}</Button></div>}
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
        {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => {
          const on = khatma.includes(n);
          return <button key={n} type="button" aria-pressed={on} aria-label={`${t("juz")} ${n}`} onClick={() => toggleJuz(n)} className={cn("grid aspect-square place-items-center rounded-lg border font-bold tabular-nums transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>{n}</button>;
        })}
      </div>
    </Card>
  );
}

const PHRASES: L3[] = [
  ["سُبْحَانَ اللَّهِ", "SubhanAllah", "SoubhanAllah"], ["الْحَمْدُ لِلَّهِ", "Alhamdulillah", "Alhamdoulillah"], ["اللَّهُ أَكْبَرُ", "Allahu Akbar", "Allahou Akbar"],
  ["لَا إِلَهَ إِلَّا اللَّهُ", "La ilaha illa Allah", "La ilaha illa Allah"], ["أَسْتَغْفِرُ اللَّهَ", "Astaghfirullah", "Astaghfiroullah"], ["اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ", "Allahumma salli ala Muhammad", "Allahoumma salli ala Mouhammad"],
];
function Tasbeeh() {
  const { t, pick, sep } = useT();
  const { tasbeeh, tapTasbeeh, setTasbeeh } = useProgress();
  const { count, target, phrase, total } = tasbeeh;
  const inRound = count === 0 ? 0 : ((count - 1) % target) + 1;
  const tap = () => { tapTasbeeh(); navigator.vibrate?.((count + 1) % target === 0 ? [40, 50, 80] : 12); };
  return (
    <Card className="text-center">
      <div role="group" aria-label={t("tasbeeh")} className="scroll-strip mx-0! px-0! pb-3">
        {PHRASES.map((p, i) => <Button key={p[1]} size="sm" variant={i === phrase ? "default" : "outline"} aria-pressed={i === phrase} onClick={() => setTasbeeh({ phrase: i, count: 0 })}>{pick(p)}</Button>)}
      </div>
      <button type="button" onClick={tap} aria-label={`${t("tapToCount")} ${inRound}/${target}`} className="mx-auto my-4 grid aspect-square w-full max-w-72 touch-manipulation place-content-center gap-2 rounded-full border-8 border-muted bg-emerald-deep p-6 text-white transition-transform active:scale-[.98]"
        style={{ backgroundImage: `radial-gradient(closest-side, #064e3b 99%, transparent), conic-gradient(#f0b34a ${(inRound / target) * 360}deg, transparent 0)`, backgroundOrigin: "border-box", borderColor: "transparent" }}>
        <span lang="ar" className="arabic text-2xl">{PHRASES[phrase][0]}</span>
        <span className="text-6xl font-extrabold tabular-nums">{inRound}</span>
        <span className="text-white/75"><bdi>/ {target}</bdi></span>
      </button>
      <p className="mb-4 text-muted-foreground">{t("round")} {Math.ceil(count / target) || 1}{sep}{t("countTotal")} {total}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="font-semibold">{t("target")}</span>
        {[33, 99, 100].map((n) => <Button key={n} size="sm" variant={n === target ? "default" : "outline"} aria-pressed={n === target} onClick={() => setTasbeeh({ target: n, count: 0 })}>{n}</Button>)}
        <Input type="number" inputMode="numeric" min={1} max={10000} className="h-9 w-28" placeholder={t("customTarget")} aria-label={t("customTarget")} value={[33, 99, 100].includes(target) ? "" : target}
          onChange={(e) => { const n = Math.floor(+e.target.value); if (n >= 1 && n <= 10000) setTasbeeh({ target: n, count: 0 }); }} />
        <Button size="iconSm" variant="ghost" aria-label={t("reset")} onClick={() => setTasbeeh({ count: 0 })}><RotateCcw className="size-4" /></Button>
      </div>
    </Card>
  );
}

function QuizForm({ items, submit, onClose }: { items: QuizItem[]; submit: (a: Record<string, number>) => Promise<QuizResult>; onClose: (r: QuizResult) => void }) {
  const { t, pick } = useT();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const send = async () => {
    setState("busy");
    try { setResult(await submit(answers)); setState("idle"); } catch { setState("error"); }
  };
  return (
    <div className="space-y-4">
      {items.map((q, i) => (
        <Card key={q.id} role="radiogroup" aria-labelledby={`q-${q.id}`}>
          <h3 id={`q-${q.id}`} className="mb-3 text-lg font-bold">{i + 1}. {pick(q.question)}</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {q.options.map((o, j) => {
              const chosen = answers[q.id] === j;
              const right = result?.answers[q.id] === j;
              return (
                <button key={j} type="button" role="radio" aria-checked={chosen} disabled={!!result} onClick={() => setAnswers({ ...answers, [q.id]: j })}
                  className={cn("flex min-h-12 items-center justify-between gap-2 rounded-lg border px-4 text-start font-medium transition-colors", !result && "hover:border-primary", chosen && "border-primary bg-accent", result && chosen && !right && "border-destructive text-destructive", right && "border-primary bg-primary text-primary-foreground")}>
                  <bdi>{pick(o)}</bdi>{right && <Check className="size-4" />}
                </button>
              );
            })}
          </div>
        </Card>
      ))}
      {result ? (
        <Card className="text-center" role="status"><p className="text-2xl font-extrabold">{t("quizScore", { a: result.score, b: result.total })}</p><Button className="mt-4" onClick={() => onClose(result)}>{t("close")}</Button></Card>
      ) : (
        <>{state === "error" && <p role="alert" className="text-center text-destructive">{t("loadFailed")}</p>}
          <Button className="w-full" disabled={Object.keys(answers).length < items.length || state === "busy"} onClick={send}>{t("submit")}</Button></>
      )}
    </div>
  );
}

const practice = (): QuizItem[] => [...QUIZ].map((q) => [Math.random(), q] as const).sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, q]) => q);
function grade(items: QuizItem[], answers: Record<string, number>): QuizResult {
  const key = Object.fromEntries(items.map((q) => [q.id, QUIZ.find((x) => x.id === q.id)!.answer]));
  return { score: items.filter((q) => answers[q.id] === key[q.id]).length, total: items.length, awarded: false, answers: key };
}

function Quiz() {
  const { t } = useT();
  const { profile, backend } = useAuth();
  const [items, setItems] = useState<QuizItem[] | null>(null);
  const [mode, setMode] = useState<"idle" | "practice" | "daily">("idle");
  const [last, setLast] = useState<QuizResult | null>(null);
  const [plays, setPlays] = useState(0);
  const played = useLoad(profile && backend ? `played:${profile.id}:${dayKey()}:${plays}` : null, () => backend!.quizPlayedToday(profile!.id));
  const daily = useLoad(mode === "daily" ? `daily:${dayKey()}` : null, () => backend!.dailyQuiz());

  if (mode === "practice" && items) return <QuizForm key={items[0].id} items={items} submit={async (a) => grade(items, a)} onClose={() => setMode("idle")} />;
  if (mode === "daily") {
    return (
      <Async state={daily}>
        {(list) => <QuizForm items={list} submit={async (a) => {
          const r = await backend!.submitQuiz(a);
          if (r.awarded) useProgress.getState().addQuizWin();
          return r;
        }} onClose={(r) => { setLast(r); setPlays(plays + 1); setMode("idle"); }} />}
      </Async>
    );
  }
  return (
    <Card className="p-8 text-center">
      <Khatam className="mx-auto mb-4 size-16 text-2xl">5</Khatam>
      {last && <p className="mb-3 text-lg font-bold">{t(last.awarded ? "quizWon" : "quizLost")}</p>}
      <p className="mx-auto mb-5 max-w-[45ch]">{!profile ? t("quizSignIn") : played.data ? t("quizPlayed") : t("quizIntro")}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {profile ? !played.data && <Button variant="gold" disabled={played.loading} onClick={() => setMode("daily")}>{t("startQuiz")}</Button> : <Button asChild><Link to="/profile">{t("signIn")}</Link></Button>}
        <Button variant="outline" onClick={() => { setItems(practice()); setMode("practice"); }}>{t("practice")}</Button>
      </div>
    </Card>
  );
}

const CHALLENGES: { id: string; text: L3 }[] = [
  { id: "page", text: ["اقرأ صفحة من القرآن بتدبّر", "Read a page of the Quran with reflection", "Lire une page du Coran avec méditation"] },
  { id: "duha", text: ["صلِّ ركعتي الضحى", "Pray two rak'ahs of Duha", "Prier deux rak'as de Doha"] },
  { id: "istighfar", text: ["استغفر الله مئة مرة", "Ask Allah's forgiveness 100 times", "Demander pardon à Allah 100 fois"] },
  { id: "sadaqa", text: ["تصدّق ولو بالقليل", "Give charity, even a little", "Faire une aumône, même modeste"] },
  { id: "family", text: ["اتصل بقريب لم تكلمه منذ مدة", "Call a relative you haven't spoken to lately", "Appeler un proche à qui vous n'avez pas parlé récemment"] },
  { id: "kahf", text: ["اقرأ عشر آيات من سورة الكهف", "Read ten verses of Al-Kahf", "Lire dix versets d'Al-Kahf"] },
  { id: "salawat", text: ["صلِّ على النبي ﷺ عشر مرات", "Send prayers upon the Prophet ﷺ ten times", "Prier sur le Prophète ﷺ dix fois"] },
  { id: "parents", text: ["ادعُ لوالديك", "Make dua for your parents", "Invoquer Allah pour vos parents"] },
  { id: "hadith", text: ["احفظ حديثًا من الأربعين النووية", "Memorise one of the 40 Hadith", "Mémoriser l'un des 40 hadiths"] },
  { id: "smile", text: ["ألقِ السلام على من لا تعرف", "Greet someone you don't know with salam", "Saluer quelqu'un que vous ne connaissez pas"] },
  { id: "witr", text: ["صلِّ الوتر قبل النوم", "Pray Witr before you sleep", "Prier le Witr avant de dormir"] },
  { id: "morning", text: ["أتمّ أذكار الصباح والمساء", "Finish the morning and evening adhkar", "Terminer les adhkar du matin et du soir"] },
];
function Challenges() {
  const { t, pick } = useT();
  const { challenges, toggleChallenge } = useProgress();
  const start = Math.floor(new Date(`${dayKey()}T00:00:00Z`).getTime() / 86400000) * 3;
  const overrides = usePublic((s) => s.overrides);
  // Challenges added by the admins come after the day's three.
  const added = overrides.filter((o) => o.kind === "challenge").map(({ id, data: d }) => ({ id: `x-${id}`, text: [String(d.ar), String(d.en || d.ar), String(d.fr || d.ar)] as const }));
  const today = [...[0, 1, 2].map((i) => CHALLENGES[(start + i) % CHALLENGES.length]), ...added];
  const done = challenges[dayKey()] ?? [];
  return (
    <Card>
      <h2 className="text-lg font-bold">{t("challenges")}</h2><p className="mb-4 text-sm text-muted-foreground">{t("challengeNote")}</p>
      <ul className="space-y-2">
        {today.map((c) => {
          const on = done.includes(c.id);
          return <li key={c.id}><button type="button" role="checkbox" aria-checked={on} onClick={() => toggleChallenge(c.id)} className={cn("flex min-h-14 w-full items-center gap-3 rounded-lg border px-4 text-start font-medium", on && "border-primary bg-accent")}><span className={cn("grid size-6 shrink-0 place-items-center rounded-md border-2", on && "border-primary bg-primary text-primary-foreground")}>{on && <Check className="size-4" />}</span>{pick(c.text)}</button></li>;
        })}
      </ul>
    </Card>
  );
}

function Badges() {
  const { t, pick } = useT();
  const p = useProgress();
  const total = Object.values(p.stats).reduce((n, d) => n + d.count, 0);
  const days = streak(p.stats);
  const chapters = STORIES.reduce((n, s) => n + s.chapters.length, 0);
  const challenges = Object.values(p.challenges).reduce((n, d) => n + d.length, 0);
  const juz = p.khatmasDone * 30 + p.khatma.length;
  const badges: { name: L3; have: number; need: number }[] = [
    { name: ["الذاكر: 100 تسبيحة", "Remembrance: 100 dhikr", "Évocation : 100 dhikr"], have: total, need: 100 },
    { name: ["المداوم: 1000 تسبيحة", "Devoted: 1,000 dhikr", "Assidu : 1 000 dhikr"], have: total, need: 1000 },
    { name: ["أسبوع متواصل", "Seven days in a row", "Sept jours d'affilée"], have: days, need: 7 },
    { name: ["شهر متواصل", "Thirty days in a row", "Trente jours d'affilée"], have: days, need: 30 },
    { name: ["أول جزء", "First juz", "Premier juz"], have: juz, need: 1 },
    { name: ["خاتم القرآن", "Finished the Quran", "Coran terminé"], have: juz, need: 30 },
    { name: ["قارئ القصص: 10 فصول", "Story reader: 10 chapters", "Lecteur : 10 chapitres"], have: p.storyRead.length, need: 10 },
    { name: ["كل القصص", "Every story", "Tous les récits"], have: p.storyRead.length, need: chapters },
    { name: ["عشرة تحديات", "Ten challenges", "Dix défis"], have: challenges, need: 10 },
    { name: ["بطل المسابقة: 5 نجوم", "Quiz champion: 5 stars", "Champion du quiz : 5 étoiles"], have: p.quizWins, need: 5 },
  ];
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {badges.map((b) => {
        const won = b.have >= b.need;
        return (
          <li key={b.name[1]}><Card className={cn("flex h-full items-center gap-4", won && "border-gold")}>
            <Khatam className={cn("size-14", !won && "opacity-40 grayscale")}>{won ? <Check className="size-5" /> : <Lock className="size-4" />}</Khatam>
            <div className="min-w-0 flex-1"><div className="font-bold">{pick(b.name)}</div><div className="mb-2 text-sm text-muted-foreground">{won ? t("earned") : <bdi>{b.have} / {b.need}</bdi>}</div><Progress value={b.have / b.need} label={pick(b.name)} /></div>
          </Card></li>
        );
      })}
    </ul>
  );
}

function Quotes() {
  const { lang, pick } = useT();
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {QUOTES.map((q) => {
        const src = formatSources([q.source], pick, "");
        return (
          <li key={q.id} className="zellige flex min-h-56 flex-col justify-between gap-4 rounded-2xl bg-emerald-deep p-6 text-white">
            <div><p lang="ar" dir="rtl" className="arabic text-2xl leading-loose!">{q.text[0]}</p>{lang !== "ar" && <p className="mt-2 text-white/85">{pick(q.text)}</p>}</div>
            <div className="flex items-center gap-1"><span className="me-auto font-semibold text-[#f0b34a]">{src}</span><span className="contents [&_button:hover]:bg-white/15"><CopyShare text={`${q.text[0]}\n${lang === "ar" ? "" : `${pick(q.text)}\n`}(${src})`} /></span></div>
          </li>
        );
      })}
    </ul>
  );
}

const TABS = [["khatma", Khatma], ["tasbeeh", Tasbeeh], ["quiz", Quiz], ["challenges", Challenges], ["badges", Badges], ["zakat", Zakat], ["quotes", Quotes]] as const;
export default function Worship() {
  const { t } = useT();
  const [params, setParams] = useSearchParams();
  return (
    <Page title={t("worship")}>
      <Tabs value={params.get("tab") ?? "khatma"} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
        <TabsList>{TABS.map(([k]) => <TabsTrigger key={k} value={k}>{t(k)}</TabsTrigger>)}</TabsList>
        {TABS.map(([k, View]) => <TabsContent key={k} value={k}><View /></TabsContent>)}
      </Tabs>
    </Page>
  );
}
