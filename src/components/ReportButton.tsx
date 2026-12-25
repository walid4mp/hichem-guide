import { Flag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { ReportKind } from "@/lib/content";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/store/auth";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";
import { Textarea } from "./ui/input";

/** Sends a mistake in a text or a recording to the admins' queue. */
export function ReportButton({ kind, target }: { kind: ReportKind; target: string }) {
  const { t } = useT();
  const { profile, backend } = useAuth();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await backend!.report(kind, target.slice(0, 200), message);
      toast.success(t("reportSent"));
      setMessage("");
      setOpen(false);
    } catch {
      toast.error(t("reportFailed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm"><Flag className="size-4" />{t("reportError")}</Button></DialogTrigger>
      <DialogContent title={t("reportError")} className="sm:w-[min(28rem,92vw)]">
        {profile && backend ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <label className="block space-y-2"><span className="font-semibold">{t("reportWhat")}</span><Textarea rows={4} required minLength={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
            <Button type="submit" className="w-full" disabled={busy || message.trim().length < 3}>{t("reportSend")}</Button>
          </form>
        ) : <p>{t("reportSignIn")}</p>}
      </DialogContent>
    </Dialog>
  );
}
