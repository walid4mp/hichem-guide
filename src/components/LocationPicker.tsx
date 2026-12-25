import { Loader2, LocateFixed } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CITIES, MOROCCO, TOWNS, WILAYAS } from "@/data/places";
import { useT } from "@/lib/i18n";
import { locateMe, usePlace } from "@/lib/location";
import { useAuth } from "@/store/auth";
import { useSettings } from "@/store/settings";
import { Button } from "./ui/button";
import { Select } from "./ui/input";

export function LocationPicker() {
  const { t, pick } = useT();
  const { location, set } = useSettings();
  const place = usePlace();
  const [busy, setBusy] = useState(false);
  const value = location.kind === "wilaya" ? `w:${location.code}` : location.kind === "city" ? `c:${location.id}` : "gps";
  const choose = (v: string) => {
    const [kind, id] = v.split(":");
    if (kind === "c") return set({ location: { kind: "city", id } });
    if (kind !== "w") return;
    set({ location: { kind: "wilaya", code: +id } });
    const { profile, backend } = useAuth.getState();
    if (profile && backend) backend.setWilaya(profile.id, id).catch(() => {}); // the local choice already applies
  };
  const gps = async () => {
    setBusy(true);
    try {
      set({ location: { kind: "gps", ...(await locateMe()) } });
    } catch {
      toast.error(t("gpsDenied"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Select wrapperClassName="flex-1" aria-label={t("location")} value={value} onChange={(e) => choose(e.target.value)}>
        {value === "gps" && <option value="gps">{"near" in place && place.near ? `${t("near")} ${pick(place.name)}` : t("myLocation")}</option>}
        <optgroup label={t("wilayas")}>
          {WILAYAS.map((w) => <option key={w.code} value={`w:${w.code}`}>{String(w.code).padStart(2, "0")} {pick(w.name)}</option>)}
          {TOWNS.map((c) => <option key={c.id} value={`c:${c.id}`}>{pick(c.name)}</option>)}
        </optgroup>
        <optgroup label={t("morocco")}>{MOROCCO.map((c) => <option key={c.id} value={`c:${c.id}`}>{pick(c.name)}</option>)}</optgroup>
        <optgroup label={t("worldCities")}>{CITIES.map((c) => <option key={c.id} value={`c:${c.id}`}>{pick(c.name)}</option>)}</optgroup>
      </Select>
      <Button variant="outline" disabled={busy} onClick={gps}>{busy ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}{t(busy ? "locating" : "useGps")}</Button>
    </div>
  );
}
