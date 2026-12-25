import { useState } from "react";
import { type TKey, useT } from "@/lib/i18n";
import { type ZakatInput, zakat } from "@/lib/zakat";
import { Input, Select } from "./ui/input";
import { Card } from "./ui/misc";

const FIELDS: [Exclude<keyof ZakatInput, "basis">, TKey][] = [
  ["goldPrice", "goldPrice"], ["silverPrice", "silverPrice"], ["cash", "cash"], ["gold", "goldGrams"], ["silver", "silverGrams"],
  ["goods", "tradeGoods"], ["owedToYou", "owedToYou"], ["debts", "yourDebts"],
];

export function Zakat() {
  const { t, lang } = useT();
  const [basis, setBasis] = useState<ZakatInput["basis"]>("gold");
  const [values, setValues] = useState<Partial<Record<string, string>>>({});
  const num = (k: string) => Math.max(0, Number(values[k]) || 0);
  const r = zakat({ basis, ...(Object.fromEntries(FIELDS.map(([k]) => [k, num(k)])) as unknown as Omit<ZakatInput, "basis">) });
  const money = (n: number) => new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-US", { maximumFractionDigits: 2 }).format(n);
  return (
    <Card>
      <p className="mb-5">{t("zakatIntro")}</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block space-y-1 sm:col-span-2"><span className="font-semibold">{t("zakatNisab")}</span><Select value={basis} onChange={(e) => setBasis(e.target.value as ZakatInput["basis"])}><option value="gold">{t("gold")}</option><option value="silver">{t("silver")}</option></Select></label>
        {FIELDS.map(([k, label]) => <label key={k} className="flex flex-col justify-end gap-1"><span className="font-semibold">{t(label)}</span><Input type="number" inputMode="decimal" min={0} step="any" dir="ltr" placeholder="0" value={values[k] ?? ""} onChange={(e) => setValues({ ...values, [k]: e.target.value })} /></label>)}
      </div>
      <div role="status" className="mt-5 rounded-xl bg-accent p-5">
        {r.nisab === null ? <p>{t("zakatNeedPrice")}</p> : r.due ? (
          <><p>{t("zakatDue")}</p><p className="text-4xl font-extrabold tabular-nums"><bdi>{money(r.due)}</bdi></p><p className="text-sm">{t("zakatAbove", { n: money(r.net) })}</p></>
        ) : <p>{t("zakatBelow", { n: money(r.nisab) })}</p>}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">{t("zakatNote")}</p>
    </Card>
  );
}
