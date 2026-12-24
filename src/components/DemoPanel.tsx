import { FlaskConical } from "lucide-react";
import { useT } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/store/auth";
import { Button } from "./ui/button";

/** Only exists when no database is configured, so it can never stand in for real permissions. */
export function DemoPanel() {
  const { t } = useT();
  const { demo, profile, startDemo } = useAuth();
  if (supabase) return null;
  return (
    <aside className="rounded-xl border-2 border-dashed border-gold p-4">
      <h2 className="flex items-center gap-2 font-bold"><FlaskConical className="size-5 text-gold-ink" />{t("demoTitle")}</h2>
      <p className="my-2 text-sm text-muted-foreground">{t("demoText")}</p>
      <div className="flex flex-wrap gap-2">
        {(["user", "admin"] as const).map((r) => <Button key={r} size="sm" variant={demo && profile?.role === r ? "default" : "outline"} onClick={() => startDemo(r)}>{t(r === "user" ? "demoUser" : "demoAdmin")}</Button>)}
      </div>
    </aside>
  );
}
