import { NextResponse } from "next/server";
import { galleryDims } from "@/lib/photo-dims";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Proporcje zdjęć do ułożenia mozaiki (bez danych osobowych – tylko nazwy plików i kształt zdjęć)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-z0-9-]{1,80}$/i.test(id)) return NextResponse.json({ dims: {} }, { status: 400 });
  try {
    const out = await galleryDims(id);
    return NextResponse.json(out, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch {
    return NextResponse.json({ dims: {}, more: false });
  }
}
