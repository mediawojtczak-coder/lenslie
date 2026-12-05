import TutorialVideo from "@/components/TutorialVideo";
import type { Metadata } from "next";
import GuideArticle, { guideMetadata } from "@/components/GuideArticle";
import { G_SELL } from "@/lib/guides-content";
import { getLang } from "@/lib/lang-server";

export async function generateMetadata(): Promise<Metadata> {
  return guideMetadata(G_SELL, await getLang());
}

export default async function Page() {
  const lang = await getLang();
  return (
    <>
      <GuideArticle g={G_SELL} lang={lang} />
      <TutorialVideo pair={{ pl: "pl3", en: "en3" }} lang={lang} />
    </>
  );
}
