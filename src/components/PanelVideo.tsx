import { VIDEOS, type VideoPair } from "@/lib/tutorial-videos";
import PanelVideoButton from "@/components/PanelVideoButton";

// Przycisk „Zobacz film” w panelu fotografa – poradnik z YouTube do danej funkcji
export default function PanelVideo({ pair, lang }: { pair: VideoPair; lang: "pl" | "en" }) {
  const key = lang === "en" ? pair.en : pair.pl;
  const v = key ? VIDEOS[key] : undefined;
  if (!v) return null;
  const len = `${Math.floor(v.seconds / 60)}:${String(v.seconds % 60).padStart(2, "0")}`;
  return <PanelVideoButton id={v.id} title={v.title} label={`${lang === "en" ? "Watch how it works" : "Zobacz film, jak to działa"} · ${len}`} close={lang === "en" ? "Close" : "Zamknij"} />;
}
