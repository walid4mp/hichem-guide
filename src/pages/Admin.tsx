import { Loader2, Star } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Empty, ErrorNote, Page } from "@/components/common";
import { DemoPanel } from "@/components/DemoPanel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SearchInput, Select, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/misc";
import { WILAYAS } from "@/data/places";
import { type Backend, isOnline, type Kpis, PAGE_SIZE, type Profile, type StarLog, type UserFilter } from "@/lib/backend";
import { formatDuration, timeAgo, useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useAuth } from "@/store/auth";

function SendStar({ user, backend, onClose, onSent }: { user: Profile; backend: Backend; onClose: () => void; onSent: () => void }) {
  const { t } = useT();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await backend.awardStar(user.id, note);
      toast.success(t("starSent"));
      onSent();
      onClose();
    } catch {
      toast.error(t("starFailed"));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent title={t("sendStarTo", { n: user.full_name ?? user.email ?? "" })} description={t("starPermanent")} className="sm:w-[min(28rem,92vw)]">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <label className="block space-y-2"><span className="font-semibold">{t("starNote")}</span><Textarea rows={3} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("starNotePh")} /></label>
          <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={onClose}>{t("cancel")}</Button><Button type="submit" variant="gold" disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <Star className="size-4 fill-current" />}{t("sendStar")}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Dashboard({ backend }: { backend: Backend }) {
  const { t, lang, pick } = useT();
  const [filter, setFilter] = useState<UserFilter>({ search: "", wilaya: "", onlineOnly: false, page: 0 });
  const [data, setData] = useState<{ kpis: Kpis; users: { rows: Profile[]; total: number }; logs: StarLog[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [target, setTarget] = useState<Profile | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    // Short delay so typing in the search box sends one request, not one per letter.
    const id = setTimeout(async () => {
      try {
        const [kpis, users, logs] = await Promise.all([backend.kpis(), backend.users(filter), backend.logs()]);
        if (live) { setData({ kpis, users, logs }); setFailed(false); }
      } catch {
        if (live) setFailed(true);
      }
    }, 250);
    return () => { live = false; clearTimeout(id); };
  }, [backend, filter, version]);

  useEffect(() => {
    // Every active user's heartbeat arrives here, so refreshes are grouped to at most one every 3 seconds.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = backend.onAdminChange(() => { timer ??= setTimeout(() => { timer = undefined; refresh(); }, 3000); });
    const poll = setInterval(refresh, 30_000); // people going offline produces no event
    return () => { off(); clearTimeout(timer); clearInterval(poll); };
  }, [backend, refresh]);

  if (failed && !data) return <ErrorNote retry={refresh} />;
  if (!data) return <div className="h-64 animate-pulse rounded-xl bg-muted" />;
  const { kpis, users, logs } = data;
  const patch = (p: Partial<UserFilter>) => setFilter({ ...filter, page: 0, ...p });
  const pages = Math.max(1, Math.ceil(users.total / PAGE_SIZE));
  const wilaya = (code: string | null) => { const w = WILAYAS.find((x) => String(x.code) === code); return w ? pick(w.name) : "—"; };
  const seen = (u: Profile) => isOnline(u) ? <span className="inline-flex items-center gap-2 font-semibold text-primary"><span className="size-2 rounded-full bg-current" />{t("onlineNow")}</span> : u.last_seen ? timeAgo(u.last_seen, lang) : t("never");
  const strip: [string, string | number][] = [[t("totalUsers"), kpis.total_users], [t("onlineNow"), kpis.online_now], [t("totalTime"), formatDuration(Number(kpis.total_seconds), lang)], [t("totalStars"), kpis.total_stars]];
  return (
    <div className="space-y-8">
      {failed && <ErrorNote retry={refresh} />}
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card lg:grid-cols-4">
        {strip.map(([label, value], i) => <div key={label} className={cn("p-4 sm:p-5", i % 2 && "border-s", i > 1 && "border-t lg:border-t-0", i === 2 && "lg:border-s")}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums sm:text-3xl"><bdi>{value}</bdi></dd></div>)}
      </dl>
      <section>
        <h2 className="mb-3 text-xl font-bold">{t("users")}</h2>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">
          <SearchInput className="flex-1" label={t("searchUsers")} value={filter.search} onChange={(e) => patch({ search: e.target.value })} />
          <Select wrapperClassName="sm:w-52" aria-label={t("wilaya")} value={filter.wilaya} onChange={(e) => patch({ wilaya: e.target.value })}><option value="">{t("allWilayas")}</option>{WILAYAS.map((w) => <option key={w.code} value={w.code}>{w.code} {pick(w.name)}</option>)}</Select>
          <Button variant={filter.onlineOnly ? "default" : "outline"} aria-pressed={filter.onlineOnly} onClick={() => patch({ onlineOnly: !filter.onlineOnly })}>{t("onlineOnly")}</Button>
        </div>
        {!users.rows.length ? <Empty>{t("noResults")}</Empty> : (
          <>
            {/* Phones get one card per person: seven columns do not fit. */}
            <ul className="space-y-3 md:hidden">
              {users.rows.map((u) => (
                <li key={u.id}><Card className="space-y-3">
                  <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><div className="truncate font-bold">{u.full_name}</div><div className="truncate text-sm text-muted-foreground">{u.email}</div></div><span className="flex shrink-0 items-center gap-1 font-bold text-gold-ink"><Star className="size-4 fill-gold text-gold" />{u.stars_count}</span></div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm"><span>{wilaya(u.selected_wilaya)}</span><bdi>{formatDuration(u.total_time_seconds, lang)}</bdi><span>{seen(u)}</span></div>
                  <Button size="sm" variant="gold" className="w-full" onClick={() => setTarget(u)}>{t("sendStar")} ⭐</Button>
                </Card></li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
              <table className="w-full text-start whitespace-nowrap">
                <thead><tr className="border-b text-sm text-muted-foreground">{[t("fullName"), t("email"), t("wilaya"), t("timeInApp"), t("lastSeen"), t("stars"), ""].map((h, i) => <th key={i} scope="col" className="p-3 text-start font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {users.rows.map((u) => (
                    <tr key={u.id} className="border-b last:border-0">
                      <th scope="row" className="max-w-48 truncate p-3 text-start font-bold">{u.full_name}</th><td className="max-w-56 truncate p-3">{u.email}</td><td className="p-3">{wilaya(u.selected_wilaya)}</td>
                      <td className="p-3 tabular-nums"><bdi>{formatDuration(u.total_time_seconds, lang)}</bdi></td><td className="p-3">{seen(u)}</td><td className="p-3 font-bold tabular-nums">{u.stars_count}</td>
                      <td className="p-2 text-end"><Button size="sm" variant="gold" onClick={() => setTarget(u)}>{t("sendStar")} ⭐</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && <div className="mt-3 flex items-center justify-between"><Button size="sm" variant="outline" disabled={!filter.page} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>{t("previous")}</Button><span className="text-sm">{t("pageOf", { a: filter.page + 1, b: pages })}</span><Button size="sm" variant="outline" disabled={filter.page + 1 >= pages} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>{t("next")}</Button></div>}
          </>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-xl font-bold">{t("audit")}</h2>
        {!logs.length ? <Empty>{t("noLogs")}</Empty> : (
          <ol className="divide-y rounded-xl border bg-card">
            {logs.map((l) => (
              <li key={l.id} className="flex gap-3 p-4"><Star className="mt-1 size-4 shrink-0 fill-gold text-gold" />
                <div className="min-w-0 flex-1"><p className="break-words"><strong>{l.user_name}</strong> <span className="text-muted-foreground">{t("from")} {l.admin_name ?? t("autoQuiz")}</span></p>{l.note && <p dir="auto" className="break-words">{l.note}</p>}</div>
                <time dateTime={l.created_at} className="shrink-0 text-sm text-muted-foreground">{timeAgo(l.created_at, lang)}</time>
              </li>
            ))}
          </ol>
        )}
      </section>
      {target && <SendStar user={target} backend={backend} onClose={() => setTarget(null)} onSent={refresh} />}
    </div>
  );
}

export default function Admin() {
  const { t } = useT();
  const { status, profile, backend, demo } = useAuth();
  const allowed = profile?.role === "admin" && backend;
  return (
    <Page wide title={t("admin")}>
      {status === "loading" ? <div className="h-64 animate-pulse rounded-xl bg-muted" /> : allowed ? (
        <div className="space-y-6">{demo && <DemoPanel />}<Dashboard backend={backend} /></div>
      ) : <div className="space-y-5"><Empty>{t("noAccess")}</Empty><DemoPanel /></div>}
    </Page>
  );
}
