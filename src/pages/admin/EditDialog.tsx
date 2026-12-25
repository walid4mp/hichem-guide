import { Loader2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useT } from "@/lib/i18n";

export type Values = Record<string, string>;
export interface Field {
  key: string; label: string; kind?: "text" | "area" | "select" | "date" | "number"; options?: [value: string, label: string][];
  hint?: string; required?: boolean; dir?: "ltr" | "rtl"; max?: number; min?: number;
}

/** One form for every admin change. The reason is always asked for, because the database refuses a change without one. */
export function EditDialog({ title, description, fields = [], initial = {}, submitLabel, withSource, preview, onSubmit, onClose }: {
  title: string; description?: string; fields?: Field[]; initial?: Values; submitLabel?: string; withSource?: boolean;
  preview?: (v: Values) => ReactNode; onSubmit: (values: Values, reason: string, source: string) => Promise<void>; onClose: () => void;
}) {
  const { t } = useT();
  const [values, setValues] = useState<Values>(initial);
  const [reason, setReason] = useState("");
  const [source, setSource] = useState("");
  const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: false, error: "" });
  const send = async () => {
    setState({ busy: true, error: "" });
    try {
      await onSubmit(values, reason, source);
      toast.success(t("savedLogged"));
      onClose();
    } catch (e) {
      const message = (e as Error).message ?? "";
      const rule = /graded and checked|book and reference|dorar\.net link|warning flag/.test(message);
      setState({ busy: false, error: `${t("saveFailed")}: ${rule ? t("publishRule") : message}` });
    }
  };
  const control = (f: Field) => {
    const props = { value: values[f.key] ?? "", required: f.required, dir: f.dir, onChange: (e: { target: { value: string } }) => setValues({ ...values, [f.key]: e.target.value }) };
    if (f.kind === "select") return <Select {...props}>{f.options!.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>;
    if (f.kind === "area") return <Textarea rows={3} maxLength={f.max} {...props} />;
    return <Input type={f.kind === "date" ? "datetime-local" : (f.kind ?? "text")} min={f.min} max={f.kind === "number" ? f.max : undefined} maxLength={f.kind === "number" ? undefined : f.max} {...props} />;
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !state.busy && onClose()}>
      <DialogContent title={title} description={description}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {fields.map((f) => <label key={f.key} className="block space-y-1"><span className="font-semibold">{f.label}</span>{control(f)}{f.hint && <span className="block text-sm text-muted-foreground">{f.hint}</span>}</label>)}
          {preview && <div><p className="mb-2 font-semibold">{t("preview")}</p>{preview(values)}</div>}
          {withSource && <label className="block space-y-1"><span className="font-semibold">{t("sourceRef")}</span><Input dir="auto" value={source} onChange={(e) => setSource(e.target.value)} /></label>}
          <label className="block space-y-1"><span className="font-semibold">{t("reason")}</span><Textarea rows={2} required minLength={3} maxLength={280} value={reason} onChange={(e) => setReason(e.target.value)} /><span className="block text-sm text-muted-foreground">{t("reasonHint")}</span></label>
          {state.error && <p role="alert" className="font-semibold text-destructive">{state.error}</p>}
          <div className="flex justify-end gap-2"><Button variant="outline" disabled={state.busy} onClick={onClose}>{t("cancel")}</Button><Button type="submit" disabled={state.busy || reason.trim().length < 3}>{state.busy && <Loader2 className="size-4 animate-spin" />}{submitLabel ?? t("save")}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
