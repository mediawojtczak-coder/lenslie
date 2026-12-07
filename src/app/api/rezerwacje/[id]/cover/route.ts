import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, BUCKET } from "@/lib/r2";
import { getEvent } from "@/lib/bookings";

export const runtime = "nodejs";

// Stały adres okładki strony rezerwacji (strona i podgląd linku w Messengerze/Instagramie) → podpisany link do pliku
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await getEvent(id);
  if (!e?.cover) return new NextResponse(null, { status: 404 });
  const url = await getSignedUrl(r2, new GetObjectCommand({ Bucket: BUCKET, Key: e.cover }), { expiresIn: 3600 });
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "public, max-age=1800" } });
}
