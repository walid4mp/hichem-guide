import { Bookmark, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { CopyShare, ListenButton } from "@/components/common";
import { SpeechControls } from "@/components/SpeechControls";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/misc";
import { VersePassage } from "@/components/VersePassage";
import { formatSources } from "@/data/sources";
import { STORIES } from "@/data/stories";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useProgress } from "@/store/progress";

export default function StoryPage() {
  const { t, pick, lang, dir, sep } = useT();
  const { id } = useParams();
  const { storyRead, storySaved, toggle } = useProgress();
  const story = STORIES.find((s) => s.id === id);
  if (!story) return <Navigate to="/stories" replace />;
  const Back = dir === "rtl" ? ChevronRight : ChevronLeft;
  const read = story.chapters.filter((_, i) => storyRead.includes(`${story.id}:${i}`)).length;
  return (
    <article className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-2">
        <Button asChild variant="ghost" size="icon"><Link to={`/stories?tab=${story.kind}`} aria-label={t("back")}><Back className="size-5" /></Link></Button>
        <div className="min-w-0 flex-1"><h1 className="text-2xl leading-snug font-extrabold">{pick(story.name)}</h1><p className="text-muted-foreground">{pick(story.line)}</p></div>
        <SpeechControls />
      </div>
      <div className="mb-8 flex items-center gap-3"><Progress className="flex-1" value={read / story.chapters.length} label={t("read")} /><span className="text-sm text-muted-foreground tabular-nums">{read} / {story.chapters.length} {t("chapters")}</span></div>
      <div className="space-y-10">
        {story.chapters.map((c, i) => {
          const key = `${story.id}:${i}`;
          const done = storyRead.includes(key);
          const saved = storySaved.includes(key);
          return (
            <section key={key} aria-labelledby={key}>
              <p className="text-sm text-muted-foreground">{t("chapter")} {i + 1}</p>
              <h2 id={key} className="mb-3 text-xl font-bold">{pick(c.title)}</h2>
              <p className="mb-4 max-w-[70ch] text-lg leading-loose">{pick(c.body)}</p>
              <div className="mb-4 flex flex-wrap items-center gap-1">
                <ListenButton id={`story:${key}`} title={`${pick(story.name)}${sep}${pick(c.title)}`} text={`${pick(c.title)}. ${pick(c.body)}`} lang={lang} />
                <Button size="sm" variant={done ? "default" : "outline"} aria-pressed={done} onClick={() => toggle("storyRead", key)}><Check className="size-4" />{t(done ? "read" : "markRead")}</Button>
                <Button size="iconSm" variant="ghost" aria-pressed={saved} aria-label={t("bookmark")} onClick={() => toggle("storySaved", key)}><Bookmark className={cn("size-4", saved && "fill-gold text-gold")} /></Button>
                <CopyShare text={`${pick(c.title)}\n${pick(c.body)}`} />
              </div>
              {c.quran && <VersePassage surah={c.quran[0]} from={c.quran[1]} to={c.quran[2]} />}
              {c.sources && <p className="mt-3 text-sm text-muted-foreground">{t("source")}: {formatSources(c.sources, pick, sep)}</p>}
            </section>
          );
        })}
      </div>
    </article>
  );
}
