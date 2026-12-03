import type { Metadata } from "next";
import GuideArticle, { guideMetadata } from "@/components/GuideArticle";
import { G_ALBUM } from "@/lib/guides-content";
import { getLang } from "@/lib/lang-server";

export async function generateMetadata(): Promise<Metadata> {
  return guideMetadata(G_ALBUM, await getLang());
}

export default async function Page() {
  return <GuideArticle g={G_ALBUM} lang={await getLang()} />;
}
