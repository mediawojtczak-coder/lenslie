import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getUser } from "@/lib/supabase/server";
import { r2, BUCKET } from "@/lib/r2";
import { studioAllowed, getClient } from "@/lib/studio";

export const runtime = "nodejs";

// Podgląd PDF umowy podpisanej poza Lenslie (tylko dla fotografa)
export async function GET(req: Request) {
  const { user } = await getUser();
  if (!user || !studioAllowed(user.email)) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const c = await getClient(user.id, id.slice(0, 40));
  if (!c?.external?.file) return NextResponse.json({ error: "Nie znaleziono pliku." }, { status: 404 });
  const url = await getSignedUrl(
    r2,
    new GetObjectCommand({ Bucket: BUCKET, Key: c.external.file, ResponseContentType: "application/pdf", ResponseContentDisposition: "inline" }),
    { expiresIn: 600 },
  );
  return NextResponse.redirect(url);
}
