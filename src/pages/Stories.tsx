import { Bookmark } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Empty, Page } from "@/components/common";
import { SpeechControls } from "@/components/SpeechControls";
import { Progress } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { STORIES, type Story } from "@/data/stories";
import { useT } from "@/lib/i18n";
import { useProgress } from "@/store/progress";

export default function Stories() {
  const { t, pick } = useT();
  const [params, setParams] = useSearchParams();
  const { storyRead, storySaved } = useProgress();
  const savedIn = (s: Story) => s.chapters.some((_, i) => storySaved.includes(`${s.id}:${i}`));
  const list = (stories: Story[]) => stories.length ? (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {stories.map((s) => {
        const read = s.chapters.filter((_, i) => storyRead.includes(`${s.id}:${i}`)).length;
        return (
          <li key={s.id}>
            <Link to={`/stories/${s.id}`} className="flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary">
              <span className="flex items-start gap-2">
                <span className="min-w-0 flex-1"><span className="block text-lg leading-snug font-bold">{pick(s.name)}</span><span className="block text-sm text-muted-foreground">{pick(s.line)}</span></span>
                {savedIn(s) && <Bookmark className="size-4 shrink-0 fill-gold text-gold" />}
              </span>
              <span className="mt-auto flex items-center gap-3 text-sm text-muted-foreground"><Progress className="flex-1" value={read / s.chapters.length} label={pick(s.name)} /><bdi className="tabular-nums">{read}/{s.chapters.length}</bdi></span>
            </Link>
          </li>
        );
      })}
    </ul>
  ) : <Empty>{t("emptySaved")}</Empty>;
  return (
    <Page title={t("stories")} action={<SpeechControls />}>
      <Tabs value={params.get("tab") ?? "prophet"} onValueChange={(tab) => setParams({ tab }, { replace: true })}>
        <TabsList><TabsTrigger value="prophet">{t("prophets")}</TabsTrigger><TabsTrigger value="companion">{t("sahaba")}</TabsTrigger><TabsTrigger value="saved">{t("saved")}</TabsTrigger></TabsList>
        <TabsContent value="prophet">{list(STORIES.filter((s) => s.kind === "prophet"))}</TabsContent>
        <TabsContent value="companion">{list(STORIES.filter((s) => s.kind === "companion"))}</TabsContent>
        <TabsContent value="saved">{list(STORIES.filter(savedIn))}</TabsContent>
      </Tabs>
    </Page>
  );
}
