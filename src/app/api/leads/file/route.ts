import { NextResponse } from "next/server";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, BUCKET } from "@/lib/r2";
import { getUser } from "@/lib/supabase/server";
import { getLead, leadByToken, getChat, isLeadId, chatFileKey } from "@/lib/leads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Otwarcie załącznika PDF z rozmowy: klient (link z tokenem) albo fotograf, który prowadzi tę rozmowę
export async function GET(req: Request) {
  const u = new URL(req.url);
  const token = u.searchParams.get("t");
  const fid = u.searchParams.get("f") ?? "";
  const notFound = () => NextResponse.json({ error: "Nie ma takiego pliku." }, { status: 404 });
  if (!/^[0-9a-f]{16}$/.test(fid)) return notFound();

  let leadId: string, uid: string;
  if (token) {
    const l = await leadByToken(token);
    const p = u.searchParams.get("p") ?? "";
    if (!l || l.withdrawnAt || l.purgedAt || !l.takers.some((t) => t.uid === p)) return notFound();
    leadId = l.id;
    uid = p;
  } else {
    const { user } = await getUser();
    const id = u.searchParams.get("id");
    if (!user || !isLeadId(id)) return notFound();
    const l = await getLead(id);
    if (!l || !l.takers.some((t) => t.uid === user.id)) return notFound();
    leadId = l.id;
    uid = user.id;
  }
  const msg = (await getChat(leadId, uid)).msgs.find((m) => m.file?.id === fid);
  if (!msg?.file) return notFound();
  const name = msg.file.name.replace(/"/g, "");
  const url = await getSignedUrl(
    r2,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: chatFileKey(leadId, uid, fid),
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: `inline; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
    }),
    { expiresIn: 600 },
  );
  return NextResponse.redirect(url);
}
