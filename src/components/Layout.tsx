import {
  BookHeart, BookOpen, BookText, CloudFog, CloudRain, CloudSnow, CloudSun, HandHeart, Home, Info, Landmark, LayoutDashboard, type LucideIcon,
  Moon, MoreHorizontal, Pause, Play, ScrollText, SkipBack, SkipForward, Sun, Trophy, UserRound, X, Zap,
} from "lucide-react";
import { Component, type ReactNode, Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useHeartbeat } from "@/hooks/useHeartbeat";
import { useFocusMode } from "@/store/ui";
import { usePublic } from "@/store/content";
import { useReminders } from "@/hooks/useReminders";
import { useNow } from "@/hooks/useNow";
import { useAdhanAlert } from "@/hooks/usePrayer";
import { gregorianDate, hijriDate } from "@/lib/dates";
import { type TKey, translate, useT } from "@/lib/i18n";
import { usePlace } from "@/lib/location";
import { cn } from "@/lib/utils";
import { useWeather, type Weather } from "@/lib/weather";
import { useAuth } from "@/store/auth";
import { usePlayer } from "@/store/player";
import { isDark, useSettings } from "@/store/settings";
import { NowPlaying } from "./NowPlaying";
import { ErrorNote, Khatam, StarBadge } from "./common";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { SettingRow, Switch } from "./ui/misc";

type NavItem = { to: string; key: TKey; icon: LucideIcon };
const MAIN: NavItem[] = [
  { to: "/", key: "home", icon: Home }, { to: "/quran", key: "quran", icon: BookOpen },
  { to: "/adhkar", key: "adhkar", icon: HandHeart }, { to: "/prayer", key: "prayer", icon: Landmark },
];
const REST: NavItem[] = [
  { to: "/tafsir", key: "tafsirAsbab", icon: BookText }, { to: "/stories", key: "stories", icon: BookHeart },
  { to: "/hadith", key: "hadithFiqh", icon: ScrollText }, { to: "/worship", key: "worship", icon: Trophy },
  { to: "/profile", key: "profile", icon: UserRound }, { to: "/about", key: "about", icon: Info },
];
const useRest = () => {
  const admin = useAuth((s) => s.profile?.role === "admin");
  return admin ? [...REST, { to: "/admin", key: "admin", icon: LayoutDashboard } as NavItem] : REST;
};

function Sidebar() {
  const { t } = useT();
  const rest = useRest();
  return (
    <aside className="zellige sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto bg-emerald-deep text-white lg:flex dark:bg-[#04170f]">
      <NavLink to="/" className="flex items-center gap-3 p-5">
        <Khatam className="size-11"><span className="size-2 rounded-full bg-[#f0b34a]" /></Khatam>
        <span className="text-lg leading-snug font-extrabold">{t("appName")}</span>
      </NavLink>
      <nav aria-label={t("explore")} className="flex-1 space-y-1 px-3">
        {[...MAIN, ...rest].map(({ to, key, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cn("flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white", isActive && "bg-white/15 font-bold text-white")}>
            <Icon className="size-5 shrink-0" /><span>{t(key)}</span>
          </NavLink>
        ))}
      </nav>
      <p className="p-5 text-sm text-white/65">M.I.H Digital Solution</p>
    </aside>
  );
}

function BottomNav() {
  const { t } = useT();
  const rest = useRest();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);
  const cls = (active: boolean) => cn("flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold text-muted-foreground", active && "text-primary");
  return (
    <nav aria-label={t("explore")} className="flex border-t bg-card pb-[var(--safe-bottom)] lg:hidden">
      {MAIN.map(({ to, key, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => cls(isActive)}>
          <Icon className="size-5" /><span className="max-w-full truncate px-1">{t(key)}</span>
        </NavLink>
      ))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger className={cls(rest.some((r) => pathname.startsWith(r.to)))}>
          <MoreHorizontal className="size-5" /><span>{t("more")}</span>
        </DialogTrigger>
        <DialogContent title={t("more")}>
          <div className="grid grid-cols-2 gap-3">
            {rest.map(({ to, key, icon: Icon }) => (
              <NavLink key={to} to={to} className="flex min-h-24 flex-col justify-between gap-3 rounded-xl border bg-background p-4 font-semibold hover:bg-accent">
                <Icon className="size-6 text-primary" /><span className="leading-snug">{t(key)}</span>
              </NavLink>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </nav>
  );
}

function weatherIcon({ code }: Weather): LucideIcon {
  if (code <= 1) return Sun;
  if (code <= 3) return CloudSun;
  if (code <= 48) return CloudFog;
  if (code >= 95) return Zap;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return CloudSnow;
  return CloudRain;
}

function Header() {
  const { t, pick, lang, sep } = useT();
  const place = usePlace();
  const weather = useWeather(place);
  const now = useNow(60_000);
  const { theme, hijriOffset, set } = useSettings();
  const profile = useAuth((s) => s.profile);
  const dark = isDark(theme);
  const WeatherIcon = weather && weatherIcon(weather);
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 pt-[var(--safe-top)] backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3">
        {/* The text column is the only part allowed to shrink. Badges and buttons keep their size. */}
        <NavLink to="/prayer" className="min-w-0 flex-1 rounded-lg">
          <span className="flex items-center gap-2">
            <span className="truncate font-bold">{pick(place.name)}</span>
            {weather && WeatherIcon && (
              <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-muted-foreground tabular-nums"><WeatherIcon className="size-4" /><bdi>{weather.temp}°</bdi></span>
            )}
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            {hijriDate(now, lang, hijriOffset, place.tz)}<span className="hidden md:inline">{sep}{gregorianDate(now, lang, place.tz)}</span>
          </span>
        </NavLink>
        {profile && <NavLink to="/profile" className="shrink-0 rounded-full"><StarBadge count={profile.stars_count} /></NavLink>}
        <Button variant="ghost" size="icon" aria-label={t("toggleTheme")} onClick={() => set({ theme: dark ? "light" : "dark" })}>{dark ? <Sun className="size-5" /> : <Moon className="size-5" />}</Button>
        {!profile && <Button asChild size="sm"><NavLink to="/profile">{t("signIn")}</NavLink></Button>}
      </div>
    </header>
  );
}

const RATES = [0.75, 1, 1.25, 1.5];

function MiniPlayer() {
  const { t, dir } = useT();
  const { mode, status, title, label, progress, sleepAt, toggle, next, previous, stop, setRate } = usePlayer();
  const rate = useSettings((s) => (mode === "speech" ? s.speechRate : s.audioRate));
  if (mode === "idle") return null;
  const flip = dir === "rtl" ? "-scale-x-100" : "";
  return (
    <section aria-label={title} className="border-t bg-card">
      <div className="h-1 bg-muted"><div className="h-full bg-gold transition-[width]" style={{ width: `${progress * 100}%` }} /></div>
      <div className="mx-auto flex max-w-6xl items-center gap-1 px-3 py-2">
        <Dialog>
          <DialogTrigger aria-label={`${t("nowPlaying")}: ${title}`} className="min-h-10 min-w-0 flex-1 rounded-lg text-start">
            <span className="flex items-center gap-1.5 text-sm font-bold"><span className="truncate">{title}</span>{sleepAt && <Moon className="size-3.5 shrink-0 text-gold" aria-label={t("sleepTimer")} />}</span>
            {label && <span className="block truncate text-xs text-muted-foreground">{label}</span>}
          </DialogTrigger>
          <NowPlaying />
        </Dialog>
        <Button variant="ghost" size="iconSm" className="w-12 text-sm tabular-nums" aria-label={`${t("speed")} ${rate}`} onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}><bdi>{rate}×</bdi></Button>
        <Button variant="ghost" size="iconSm" aria-label={t("previous")} onClick={previous}><SkipBack className={cn("size-4", flip)} /></Button>
        <Button size="icon" className={cn("rounded-full", status === "loading" && "animate-pulse")} aria-label={t(status === "paused" ? "play" : "pause")} onClick={toggle}>
          {status === "paused" ? <Play className={cn("size-5", flip)} /> : <Pause className="size-5" />}
        </Button>
        <Button variant="ghost" size="iconSm" aria-label={t("next")} onClick={next}><SkipForward className={cn("size-4", flip)} /></Button>
        <Button variant="ghost" size="iconSm" aria-label={t("stop")} onClick={stop}><X className="size-4" /></Button>
      </div>
    </section>
  );
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    const { lang } = useSettings.getState();
    return (
      <div className="p-6">
        <ErrorNote message={translate(lang, "crashed")} />
        <Button className="mx-auto mt-4 flex" onClick={() => location.reload()}>{translate(lang, "reload")}</Button>
      </div>
    );
  }
}

/** The player and nav are one sticky block in normal flow, so page content can never sit underneath them. */
export function Layout() {
  useHeartbeat();
  useAdhanAlert();
  useReminders();
  const focus = useFocusMode((s) => s.on);
  useEffect(() => { void usePublic.getState().refresh(); }, []);
  const { pathname } = useLocation();
  // Braces matter: some browsers return a promise from scrollTo, which React would treat as a cleanup function.
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  // Quiet reading belongs to the reader, so leaving it brings the menus back.
  useEffect(() => { if (!pathname.startsWith("/quran/")) useFocusMode.getState().setOn(false); }, [pathname]);
  return (
    <div className="flex min-h-dvh">
      {!focus && <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        {!focus && <Header />}
        <main className={cn("flex-1 px-4 py-6 sm:px-6", focus && "pt-[calc(var(--safe-top)+1rem)] pb-[calc(var(--safe-bottom)+1rem)]")}><ErrorBoundary key={pathname}><Suspense fallback={<div className="mx-auto h-64 max-w-3xl animate-pulse rounded-xl bg-muted" />}><Outlet /></Suspense></ErrorBoundary></main>
        <div className="sticky bottom-0 z-40"><MiniPlayer />{!focus && <BottomNav />}</div>
      </div>
    </div>
  );
}

export function AdhanSwitch() {
  const { t } = useT();
  const { adhanAlert, set } = useSettings();
  return (
    <SettingRow label={t("adhanAlert")} hint={t("adhanHint")}>
      <Switch aria-label={t("adhanAlert")} checked={adhanAlert} onCheckedChange={(on) => {
        set({ adhanAlert: on });
        if (on && "Notification" in window && Notification.permission === "default") void Notification.requestPermission();
      }} />
    </SettingRow>
  );
}
