import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { galleryByProofToken, getProof, projectVersion } from "@/lib/album-proof";
import { getAlbumProject } from "@/lib/albums";
import { getMeta } from "@/lib/galleries";
import { getGalleryPhotosAndUsage } from "@/lib/photos";
import { getGalleryBrand } from "@/lib/profiles";
import AlbumProofView from "./AlbumProofView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Projekt albumu | Lenslie", robots: { index: false, follow: false } };

// Projekt albumu dla klienta: przeglądanie rozkładówek, uwagi, akceptacja przed drukiem
export default async function AlbumProof({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const id = await galleryByProofToken(token);
  if (!id) notFound();
  const [proof, project, meta, listing] = await Promise.all([getProof(id), getAlbumProject(id), getMeta(id).catch(() => null), getGalleryPhotosAndUsage(id).catch(() => ({ photos: [] }))]);
  if (!proof || !project?.spreads?.length) notFound();
  const brand = await getGalleryBrand(id).catch(() => null);
  const used = new Set(project.spreads.flatMap((s) => s.slots.map((x) => x.photo)).concat(project.spreads.map((s) => s.bgPhoto ?? "").filter(Boolean)));
  const photos = listing.photos.filter((p) => used.has(p.name)).map((p) => ({ name: p.name, url: p.webUrl }));
  const current = proof.version === projectVersion(project);
  return (
    <AlbumProofView
      token={token}
      lang={meta?.lang === "en" ? "en" : "pl"}
      title={project.title || meta?.title || ""}
      studio={brand?.studioName ?? null}
      project={project}
      photos={photos}
      status={current ? proof.status : "sent"}
      decidedAt={current ? (proof.decidedAt ?? null) : null}
      comments={proof.comments}
      clientName={proof.clientName ?? ""}
    />
  );
}
