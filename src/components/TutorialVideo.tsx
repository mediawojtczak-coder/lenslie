import { VIDEOS, UPLOADED, type VideoPair } from "@/lib/tutorial-videos";
import VideoPlayer from "@/components/VideoPlayer";

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Sekcja „Zobacz, jak to działa”: film z YouTube (wczytywany dopiero po kliknięciu), tekst filmu i dane dla Google
export default function TutorialVideo({ pair, lang, heading }: { pair: VideoPair; lang: "pl" | "en"; heading?: string }) {
  const key = lang === "en" ? pair.en : pair.pl;
  const v = key ? VIDEOS[key] : undefined;
  if (!v) return null;
  const en = lang === "en";
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: v.description,
    thumbnailUrl: [`https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`],
    uploadDate: `${UPLOADED}T12:00:00+01:00`,
    duration: `PT${Math.floor(v.seconds / 60)}M${v.seconds % 60}S`,
    contentUrl: `https://www.youtube.com/watch?v=${v.id}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`,
    inLanguage: en ? "en" : "pl",
    transcript: v.transcript.join(" "),
    publisher: { "@type": "Organization", name: "Lenslie", logo: { "@type": "ImageObject", url: "https://www.lenslie.com/icon-512.png" } },
  };
  return (
    <section className="tut-video">
      <p className="fs-label left">
        {en ? "See how it works" : "Zobacz, jak to działa"} · {mmss(v.seconds)}
      </p>
      <h2>{heading ?? v.title}</h2>
      <VideoPlayer id={v.id} title={v.title} playLabel={en ? "Play video" : "Odtwórz film"} />
      <details className="tut-text">
        <summary>{en ? "Video transcript" : "Tekst filmu"}</summary>
        {v.transcript.map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </details>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </section>
  );
}
