// Rodzaj uroczystości i usługa – z nich składa się nazwa usługi w umowie
export type Service = "zdjecia" | "film" | "oba";
export const SERVICES: { id: Service; label: string }[] = [
  { id: "zdjecia", label: "Zdjęcia" },
  { id: "film", label: "Film" },
  { id: "oba", label: "Film i zdjęcia" },
];
const OCC: Record<string, { photo: string; from: string }> = {
  "Ślub": { photo: "Reportaż ślubny", from: "ze ślubu" },
  "Ślub + sesja plenerowa": { photo: "Reportaż ślubny + sesja plenerowa", from: "ze ślubu i sesji plenerowej" },
  "Sesja plenerowa": { photo: "Sesja plenerowa", from: "z sesji plenerowej" },
  "Sesja narzeczeńska": { photo: "Sesja narzeczeńska", from: "z sesji narzeczeńskiej" },
  "Chrzciny": { photo: "Reportaż z chrzcin", from: "z chrzcin" },
  "Komunia": { photo: "Reportaż z komunii", from: "z komunii" },
  "Osiemnastka": { photo: "Reportaż z osiemnastki", from: "z osiemnastki" },
  "Inne wydarzenie": { photo: "Reportaż z wydarzenia", from: "z wydarzenia" },
};
export const OCCASIONS = Object.keys(OCC);
export function kindFor(occasion: string, service: Service) {
  const o = OCC[occasion] ?? OCC["Inne wydarzenie"];
  if (service === "film") return occasion === "Ślub" ? "Film ślubny" : `Film ${o.from}`;
  if (service === "oba") return `Film i zdjęcia ${o.from}`;
  return o.photo;
}
export const mediaOf = (c: { kind: string; service?: Service }): Service =>
  c.service ?? (/film/i.test(c.kind) ? (/zdj|reporta/i.test(c.kind) ? "oba" : "film") : "zdjecia");
export const galleryDefault = (m: Service) =>
  `prywatna galeria online Lenslie na 12 miesięcy, z możliwością pobrania ${m === "film" ? "filmu" : m === "oba" ? "zdjęć i filmu" : "zdjęć"} w pełnej rozdzielczości`;

// starsi klienci mieli tylko „kind” – zgadujemy uroczystość z nazwy
export function occasionFromKind(kind: string) {
  const k = kind.toLowerCase();
  if (k.includes("plener") && (k.includes("ślub") || k.includes("slub"))) return "Ślub + sesja plenerowa";
  if (k.includes("ślub") || k.includes("slub") || k === "film + zdjęcia") return "Ślub";
  if (k.includes("plener")) return "Sesja plenerowa";
  if (k.includes("narzecz")) return "Sesja narzeczeńska";
  if (k.includes("chrzc")) return "Chrzciny";
  if (k.includes("komuni")) return "Komunia";
  if (k.includes("osiemn")) return "Osiemnastka";
  return "Inne wydarzenie";
}

// 1 TB = 1000 GB, tak jak liczą producenci dysków
export const fmtGb = (gb: number) => (gb >= 1000 ? `${(gb / 1000).toLocaleString("pl-PL", { maximumFractionDigits: 2 })} TB` : `${gb.toLocaleString("pl-PL", { maximumFractionDigits: 1 })} GB`);
