import type { MetadataRoute } from "next";
import { FEATURES, PL_ONLY_FEATURES } from "@/lib/features";
import { GUIDES } from "@/lib/guides";
import { toEn } from "@/lib/en-paths";
import { STUDIO_EN_READY } from "@/lib/studio-kinds";

const SITE = "https://www.lenslie.com";

// Mapa strony dla Google: strony Lenslie i strony funkcji
// (bez lastModified – wcześniej była to data wygenerowania mapy, przez co Google uznaje ją za niewiarygodną)
// Każda strona ma też wersję angielską pod /en/… (np. /cennik → /en/pricing)
export default function sitemap(): MetadataRoute.Sitemap {
  const pl: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/cennik`, changeFrequency: "monthly", priority: 0.9 },
    ...(STUDIO_EN_READY ? [{ url: `${SITE}/studio`, changeFrequency: "weekly" as const, priority: 0.8 }] : []),
    { url: `${SITE}/alternatywa-pixieset`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/galeria-online-dla-fotografa`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/poradnik`, changeFrequency: "weekly", priority: 0.7 },
    ...GUIDES.map((g) => ({ url: `${SITE}/poradnik/${g.slug}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE}/znajdz-siebie`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/przypomnienie`, changeFrequency: "monthly", priority: 0.6 },
    ...FEATURES.filter((f) => !PL_ONLY_FEATURES.includes(f.slug)).map((f) => ({ url: `${SITE}/funkcje/${f.slug}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE}/rejestracja`, changeFrequency: "yearly", priority: 0.6 },
    { url: `${SITE}/regulamin`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE}/polityka-prywatnosci`, changeFrequency: "yearly", priority: 0.2 },
  ];
  const withLangs = (e: MetadataRoute.Sitemap[number]) => {
    const path = e.url.slice(SITE.length) || "/";
    return { ...e, alternates: { languages: { pl: `${SITE}${path}`, en: `${SITE}${toEn(path)}` } } };
  };
  // Strony tylko po polsku (bez wersji /en – dostaną własny angielski odpowiednik później)
  const plOnly: MetadataRoute.Sitemap = [
    { url: `${SITE}/odbitki`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/alternatywa-zalamo`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/alternatywa-photonesto`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/alternatywa-pic-time`, changeFrequency: "monthly", priority: 0.8 },
    ...(STUDIO_EN_READY ? [] : [{ url: `${SITE}/studio`, changeFrequency: "weekly" as const, priority: 0.8 }]),
    ...PL_ONLY_FEATURES.map((slug) => ({ url: `${SITE}/funkcje/${slug}`, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
  return [
    ...pl.map(withLangs),
    ...plOnly,
    ...pl.map((e) => {
      const path = e.url.slice(SITE.length) || "/";
      return { ...withLangs(e), url: `${SITE}${toEn(path)}`, priority: Math.max(0.1, (e.priority ?? 0.5) - 0.1) };
    }),
  ];
}
