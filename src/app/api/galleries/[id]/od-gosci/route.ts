import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, BUCKET, safeFileName, baseName, isValidGalleryId } from "@/lib/r2";
import { guestPrefix, guestUsage, guestVideoDone, deleteGuestPhoto, deleteGuestVideo, GUEST_VIDEO_MAX } from "@/lib/guest-events";
import { galGuestId, galGuestAccess, galOwner, GAL_GUEST_LIMIT_GB } from "@/lib/gallery-guests";
import { inboxGallery } from "@/lib/inbox";

// 1 zdjęcie, 2–4 zdjęcia, 5+ zdjęć (i tak samo dla filmów)
const plural = (n: number, one: string, few: string, many: string) => (n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);

export const runtime = "nodejs";

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
const MAX_FILE = 60 * 1024 * 1024;
const uniq = (name: string) => `${Date.now().toString(36)}${randomBytes(3).toString("hex")}-${safeFileName(name)}`;

// Goście galerii dodają zdjęcia i filmy (od razu widoczne); fotograf może je usuwać
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidGalleryId(id)) return NextResponse.json({ error: "Nie ma takiej galerii." }, { status: 404 });
  const url = new URL(req.url);
  const body = (await req.json().catch(() => null)) as
    | { action?: string; files?: { name?: string; type?: string; size?: number }[]; name?: string; size?: number; type?: string; fileName?: string; kind?: string }
    | null;
  const action = body?.action ?? "photos";
  const gid = galGuestId(id);
  const prefix = guestPrefix(gid);

  // Usuwanie – tylko fotograf
  if (action === "delete") {
    if (!(await galOwner(id))) return NextResponse.json({ error: "Brak uprawnień." }, { status: 403 });
    const name = baseName(safeFileName(String(body?.name ?? "")));
    if (!name) return NextResponse.json({ error: "Nieprawidłowe dane." }, { status: 400 });
    if (body?.kind === "video") await deleteGuestVideo(gid, name);
    else await deleteGuestPhoto(gid, name);
    return NextResponse.json({ ok: true });
  }

  const { meta, ok } = await galGuestAccess(id, url.searchParams.get("t"));
  const en = meta?.lang === "en";
  const msg = (pl: string, eng: string) => (en ? eng : pl);
  if (!ok) return NextResponse.json({ error: msg("Dodawanie zdjęć jest wyłączone.", "Uploading is turned off.") }, { status: 403 });
  const full = msg("W galerii nie ma już miejsca na zdjęcia od gości.", "There is no more room for guest photos in this gallery.");

  // Po zakończonej wysyłce: jedno powiadomienie dla fotografa (panel + telefon)
  if (action === "notify") {
    const ph = Math.max(0, Math.min(500, Math.floor(Number((body as { photos?: number })?.photos) || 0)));
    const vi = Math.max(0, Math.min(100, Math.floor(Number((body as { videos?: number })?.videos) || 0)));
    if (ph + vi === 0) return NextResponse.json({ ok: true });
    const partsPl = [ph ? `${ph} ${plural(ph, "zdjęcie", "zdjęcia", "zdjęć")}` : "", vi ? `${vi} ${plural(vi, "film", "filmy", "filmów")}` : ""].filter(Boolean).join(" i ");
    const partsEn = [ph ? `${ph} ${ph === 1 ? "photo" : "photos"}` : "", vi ? `${vi} ${vi === 1 ? "video" : "videos"}` : ""].filter(Boolean).join(" and ");
    const title = meta?.title ?? id;
    await inboxGallery(id, {
      kind: "gallery",
      title: `${title}: goście dodali ${partsPl}`,
      text: "Zobacz je w sekcji „Od gości” na dole galerii.",
      url: `/galeria/${id}#od-gosci`,
      en: { title: `${title}: guests added ${partsEn}`, text: "See them in the “From guests” section at the bottom of the gallery." },
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "video-done") {
    const fileName = safeFileName(String(body?.fileName ?? ""));
    const head = await r2.send(new HeadObjectCommand({ Bucket: BUCKET, Key: `${prefix}video/${fileName}` })).catch(() => null);
    if (!head) return NextResponse.json({ error: msg("Nie znaleziono filmu.", "Video not found.") }, { status: 404 });
    await guestVideoDone(gid, baseName(fileName), fileName);
    return NextResponse.json({ ok: true });
  }

  if (action === "video") {
    const size = Number(body?.size) || 0;
    if (size <= 0 || size > GUEST_VIDEO_MAX) return NextResponse.json({ error: msg("Film może mieć najwyżej 4 GB.", "A video can be at most 4 GB.") }, { status: 400 });
    if ((await guestUsage(gid)) + size > GAL_GUEST_LIMIT_GB * 1e9) return NextResponse.json({ error: full, code: "LIMIT" }, { status: 402 });
    const type = String(body?.type || "").startsWith("video/") ? String(body?.type) : "video/mp4";
    const fileName = uniq(String(body?.name ?? "film.mp4"));
    const put = await getSignedUrl(r2, new PutObjectCommand({ Bucket: BUCKET, Key: `${prefix}video/${fileName}`, ContentType: type }), { expiresIn: 6 * 3600 });
    return NextResponse.json({ ok: true, url: put, fileName, type });
  }

  // Zdjęcia: linki do wysłania oryginału i wersji do internetu (format jak w uploadPhotos)
  const files = (body?.files ?? []).slice(0, 50);
  if (files.length === 0) return NextResponse.json({ error: msg("Nie wybrano zdjęć.", "No photos selected.") }, { status: 400 });
  if (files.some((f) => Number(f.size) > MAX_FILE)) return NextResponse.json({ error: msg("Jedno ze zdjęć jest za duże (maks. 60 MB).", "One of the photos is too large (max 60 MB).") }, { status: 400 });
  const incoming = files.reduce((s, f) => s + Math.max(0, Number(f.size) || 0), 0) * 1.3;
  if ((await guestUsage(gid)) + incoming > GAL_GUEST_LIMIT_GB * 1e9) return NextResponse.json({ error: full, code: "LIMIT" }, { status: 402 });
  const uploads = await Promise.all(
    files.map(async (f) => {
      const type = ALLOWED.includes(String(f.type)) ? String(f.type) : "image/jpeg";
      const name = uniq(String(f.name ?? "zdjecie.jpg"));
      const [originalUrl, webUrl] = await Promise.all([
        getSignedUrl(r2, new PutObjectCommand({ Bucket: BUCKET, Key: `${prefix}original/${name}`, ContentType: type }), { expiresIn: 3600 }),
        getSignedUrl(r2, new PutObjectCommand({ Bucket: BUCKET, Key: `${prefix}web/${baseName(name)}.jpg`, ContentType: "image/jpeg" }), { expiresIn: 3600 }),
      ]);
      return { name: f.name, type, originalUrl, webUrl };
    }),
  );
  return NextResponse.json({ uploads });
}
