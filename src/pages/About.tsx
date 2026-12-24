import { Mail } from "lucide-react";
import { Page } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/misc";
import { type TKey, useT } from "@/lib/i18n";

const PEOPLE: [string, TKey][] = [["محمدي ابراهيم هشام", "founder"], ["وليد", "cofounder"], ["Ninou extra", "collaborator"], ["m.i.h", "author"]];
const SOURCES: [string, string][] = [
  ["alquran.cloud", "https://alquran.cloud"], ["quran.com", "https://quran.com"], ["mp3quran.net", "https://mp3quran.net"], ["everyayah.com", "https://everyayah.com"],
  ["aladhan.com", "https://aladhan.com"], ["hadith-api (fawazahmed0)", "https://github.com/fawazahmed0/hadith-api"], ["tafsir_api (spa5k)", "https://github.com/spa5k/tafsir_api"], ["open-meteo.com", "https://open-meteo.com"],
];
export default function About() {
  const { t } = useT();
  return (
    <Page title="Hichem Guide You to Paradise" intro="M.I.H Digital Solution">
      <div className="space-y-5">
        <p className="text-lg leading-loose">{t("aboutText")}</p>
        <Card><dl className="divide-y">{PEOPLE.map(([name, role]) => <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-4 py-3"><dt className="text-muted-foreground">{t(role)}</dt><dd className="font-bold"><bdi>{name}</bdi></dd></div>)}</dl></Card>
        <Button asChild><a href="mailto:mohammediibrahimhichem@gmail.com"><Mail className="size-4" />{t("contact")}</a></Button>
        <p className="text-muted-foreground"><bdi>mohammediibrahimhichem@gmail.com</bdi></p>
        <section><h2 className="mb-3 text-xl font-bold">{t("dataSources")}</h2><ul className="space-y-2">{SOURCES.map(([n, url]) => <li key={n}><a className="text-primary underline underline-offset-4" href={url} target="_blank" rel="noreferrer">{n}</a></li>)}</ul></section>
      </div>
    </Page>
  );
}
