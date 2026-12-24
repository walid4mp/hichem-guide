import { Copy, Heart, Loader2, Pause, Share2, Star, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import type { Lang } from "@/data/types";
import type { Loaded } from "@/lib/fetch";
import { useT } from "@/lib/i18n";
import { cn, copyText, shareText } from "@/lib/utils";
import { usePlayer } from "@/store/player";
import { Button } from "./ui/button";

export const Page = ({ title, intro, action, children, wide }: { title: string; intro?: ReactNode; action?: ReactNode; children: ReactNode; wide?: boolean }) => (
  <div className={cn("mx-auto w-full", wide ? "max-w-6xl" : "max-w-3xl")}>
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {intro && <div className="mt-1 text-muted-foreground">{intro}</div>}
      </div>
      {action}
    </div>
    {children}
  </div>
);

export function ErrorNote({ retry, message }: { retry?: () => void; message?: string }) {
  const { t } = useT();
  return (
    <div role="alert" className="rounded-xl border bg-card p-6 text-center">
      <p>{message ?? t("loadFailed")}</p>
      {retry && <Button className="mt-4" onClick={retry}>{t("retry")}</Button>}
    </div>
  );
}
export const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">{children}</p>;

/** Shows a skeleton, an error with retry, or the loaded content. */
export function Async<T>({ state, children, lines = 5 }: { state: Loaded<T>; children: (data: T) => ReactNode; lines?: number }) {
  const { t } = useT();
  if (state.error) return <ErrorNote retry={state.retry} />;
  if (state.data === undefined) {
    return (
      <div role="status" aria-label={t("loading")} className="space-y-3">
        {Array.from({ length: lines }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />)}
      </div>
    );
  }
  return <>{children(state.data)}</>;
}

/** Reads a text aloud. Playing the same id again pauses it. */
export function ListenButton({ id, title, text, lang, compact }: { id: string; title: string; text: string; lang: Lang; compact?: boolean }) {
  const { t } = useT();
  const active = usePlayer((s) => s.mode === "speech" && s.activeKey === id);
  const status = usePlayer((s) => s.status);
  const { speak, toggle } = usePlayer.getState();
  const playing = active && status !== "paused";
  const Icon = active && status === "loading" ? Loader2 : playing ? Pause : Volume2;
  const label = playing ? t("pause") : t("listen");
  return (
    <Button variant={active ? "default" : "outline"} size={compact ? "iconSm" : "sm"} aria-label={compact ? label : undefined} onClick={() => (active ? toggle() : speak(id, title, text, lang))}>
      <Icon className={cn("size-4", active && status === "loading" && "animate-spin")} />
      {!compact && label}
    </Button>
  );
}

export function CopyShare({ text }: { text: string }) {
  const { t } = useT();
  return (
    <>
      <Button variant="ghost" size="iconSm" aria-label={t("copy")} onClick={async () => ((await copyText(text)) ? toast.success(t("copied")) : toast.error(text))}><Copy className="size-4" /></Button>
      <Button variant="ghost" size="iconSm" aria-label={t("share")} onClick={async () => (await shareText(text)) === "copied" && toast.success(t("copied"))}><Share2 className="size-4" /></Button>
    </>
  );
}

export function FavoriteButton({ on, onClick }: { on: boolean; onClick: () => void }) {
  const { t } = useT();
  return (
    <Button variant="ghost" size="iconSm" aria-pressed={on} aria-label={t(on ? "unfavorite" : "favorite")} onClick={onClick}>
      <Heart className={cn("size-4", on && "fill-gold text-gold")} />
    </Button>
  );
}

/** Rub el Hizb, the eight-pointed mark used in printed Qurans, around a number. */
export const Khatam = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <span className={cn("relative inline-grid size-10 shrink-0 place-items-center text-xs font-bold", className)}>
    <svg viewBox="0 0 40 40" className="absolute inset-0 text-gold" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <rect x="8" y="8" width="24" height="24" /><rect x="8" y="8" width="24" height="24" transform="rotate(45 20 20)" />
    </svg>
    <span className="relative tabular-nums">{children}</span>
  </span>
);

export function StarBadge({ count, className }: { count: number; className?: string }) {
  const { t } = useT();
  return (
    <span title={t("stars")} className={cn("inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-3 font-bold text-gold-ink tabular-nums", className)}>
      <Star className="star-glow size-4 fill-gold text-gold" aria-hidden />
      <span className="sr-only">{t("stars")}</span>{count}
    </span>
  );
}
