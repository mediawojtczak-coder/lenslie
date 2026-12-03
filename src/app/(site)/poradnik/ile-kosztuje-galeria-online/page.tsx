import type { Metadata } from "next";
import GuideArticle, { guideMetadata } from "@/components/GuideArticle";
import { G_COST } from "@/lib/guides-content";
import { getLang } from "@/lib/lang-server";

export async function generateMetadata(): Promise<Metadata> {
  return guideMetadata(G_COST, await getLang());
}

export default async function Page() {
  return <GuideArticle g={G_COST} lang={await getLang()} />;
}
