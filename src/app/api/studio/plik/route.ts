import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { isUnlocked } from "@/lib/studio-lock";
import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getUser } from "@/lib/supabase/server";
import { r2, BUCKET } from "@/lib/r2";
import { studioAllowed, getClient } from "@/lib/studio";

export const runtime = "nodejs";

// Podgląd PDF umowy podpisanej poza Lenslie (tylko dla fotografa)
export async function GET(req: Request) {
  const E = errFor(await getLang());
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) return NextResponse.json({ error: E("Brak dostępu.") }, { status: 403 });
  if (!(await isUnlocked(user.id))) return NextResponse.json({ error: E("Studio jest zablokowane – odśwież stronę i podaj PIN albo kod.") }, { status: 423 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const c = await getClient(user.id, id.slice(0, 40));
  if (!c?.external?.file) return NextResponse.json({ error: E("Nie znaleziono pliku.") }, { status: 404 });
  const url = await getSignedUrl(
    r2,
    new GetObjectCommand({ Bucket: BUCKET, Key: c.external.file, ResponseContentType: "application/pdf", ResponseContentDisposition: "inline" }),
    { expiresIn: 600 },
  );
  return NextResponse.redirect(url);
}
