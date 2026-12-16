import { DEMO_GALLERY_ID } from "@/lib/demo";
import { ClientGallery } from "./ClientGallery";
import { isValidGalleryId } from "@/lib/r2";
import { galleryShareMeta } from "@/lib/share-meta";

export const dynamic = "force-dynamic";

// Galerie są prywatne – nie pokazujemy ich w wyszukiwarkach
// Podgląd linku: okładka galerii jako miniatura, „Nazwa studia – Lenslie.com”
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "demo" || !isValidGalleryId(id)) return { robots: { index: false, follow: false } };
  return galleryShareMeta(id, "https://www.lenslie.com");
}



export default async function Galeria({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ blad?: string; motyw?: string; m?: string }>;
}) {
  const { id } = await params;
  const { blad, motyw, m } = await searchParams;

  // Przykładowa galeria ze strony głównej – prawdziwa galeria Lenslie ze wszystkimi opcjami klienta
  if (id === "demo") return <ClientGallery id={DEMO_GALLERY_ID} blad={blad} motyw={motyw} />;

  return <ClientGallery id={id} blad={blad} motyw={motyw} m={m} />;
}
