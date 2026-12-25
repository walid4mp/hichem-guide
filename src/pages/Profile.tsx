import { LayoutDashboard, LogOut, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AdhanSwitch } from "@/components/Layout";
import { Page } from "@/components/common";
import { DataSettings } from "@/components/DataSettings";
import { DemoPanel } from "@/components/DemoPanel";
import { LocationPicker } from "@/components/LocationPicker";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Card, SettingRow, Switch } from "@/components/ui/misc";
import type { Lang } from "@/data/types";
import { formatDuration, useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth";
import { isDark, useSettings } from "@/store/settings";
import { HijriAdjust } from "./Prayer";

export default function Profile() {
  const { t, lang } = useT();
  const { profile, status, signIn, signOut } = useAuth();
  const { theme, chime, set } = useSettings();
  return (
    <Page title={t("profile")}>
      <div className="space-y-5">
        {status === "loading" ? <div className="h-40 animate-pulse rounded-2xl bg-muted" /> : profile ? (
          <section className="zellige rounded-2xl bg-emerald-deep p-6 text-white">
            <div className="flex items-center gap-4">
              {profile.avatar_url ? <img src={profile.avatar_url} alt="" referrerPolicy="no-referrer" className="size-16 shrink-0 rounded-full" /> : <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white/15 text-2xl font-bold">{(profile.full_name ?? "?").slice(0, 1)}</span>}
              <div className="min-w-0"><h2 className="truncate text-xl font-bold">{profile.full_name}</h2><p className="truncate text-white/75">{profile.email}</p></div>
            </div>
            <div className="mt-6 flex items-end gap-3"><Star className="star-glow size-12 fill-[#f0b34a] text-[#f0b34a]" /><span className="text-6xl leading-none font-extrabold tabular-nums">{profile.stars_count}</span><span className="pb-1 text-lg">{t("stars")}</span></div>
            <p className="mt-2 text-white/80">{t("starsForever")}</p>
            <p className="mt-4 text-white/80">{t("timeInApp")}: <bdi className="font-bold text-white">{formatDuration(profile.total_time_seconds, lang)}</bdi></p>
          </section>
        ) : supabase && (
          <Card className="p-8 text-center"><Star className="mx-auto mb-3 size-10 fill-gold text-gold" /><p className="mb-5">{t("signInWhy")}</p><Button onClick={async () => { if (!(await signIn())) toast.error(t("signInFailed")); }}>{t("signInGoogle")}</Button></Card>
        )}
        {profile?.role === "admin" && <Button asChild variant="outline" className="w-full"><Link to="/admin"><LayoutDashboard className="size-4" />{t("admin")}</Link></Button>}
        <DemoPanel />
        <Card>
          <h2 className="mb-1 text-lg font-bold">{t("settings")}</h2>
          <div className="divide-y">
            <SettingRow label={t("language")}><Select aria-label={t("language")} value={lang} onChange={(e) => set({ lang: e.target.value as Lang })}><option value="ar">العربية</option><option value="en">English</option><option value="fr">Français</option></Select></SettingRow>
            <SettingRow label={t("darkMode")}><Switch aria-label={t("darkMode")} checked={isDark(theme)} onCheckedChange={(on) => set({ theme: on ? "dark" : "light" })} /></SettingRow>
            <SettingRow label={t("chime")}><Switch aria-label={t("chime")} checked={chime} onCheckedChange={(on) => set({ chime: on })} /></SettingRow>
            <AdhanSwitch /><HijriAdjust />
            <div className="space-y-2 py-3"><div className="font-semibold">{t("location")}</div><LocationPicker /></div>
          </div>
        </Card>
        <DataSettings />
        {profile && <Button variant="outline" onClick={() => void signOut()}><LogOut className="size-4" />{t("signOut")}</Button>}
      </div>
    </Page>
  );
}
