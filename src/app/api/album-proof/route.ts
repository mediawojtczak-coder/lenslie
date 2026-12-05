import { NextResponse } from "next/server";
import { inboxGallery } from "@/lib/inbox";
import { galleryByProofToken, getProof, saveProof, projectVersion } from "@/lib/album-proof";
import { getAlbumProject } from "@/lib/albums";
import { getOwnerContact } from "@/lib/profiles";
import { getMeta } from "@/lib/galleries";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";

export const runtime = "nodejs";

const s = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

// Klient: uwagi do rozkładówek, akceptacja projektu albo prośba o zmiany
export async function POST(req: Request) {
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const id = await galleryByProofToken(s(b.token, 40));
  const proof = id ? await getProof(id) : null;
  if (!id || !proof) return NextResponse.json({ error: "Nie znaleziono projektu." }, { status: 404 });
  const now = new Date().toISOString();
  const name = s(b.name, 80) || proof.clientName;

  if (b.action === "comment") {
    const text = s(b.text, 800);
    if (!text) return NextResponse.json({ error: "Wpisz uwagę." }, { status: 400 });
    if (proof.comments.length >= 300) return NextResponse.json({ error: "Za dużo uwag." }, { status: 400 });
    proof.comments.push({ spreadId: s(b.spreadId, 40), page: s(b.page, 40), text, at: now });
    proof.clientName = name;
    await saveProof(id, proof);
    return NextResponse.json({ ok: true, comments: proof.comments });
  }

  if (b.action === "approve" || b.action === "changes") {
    const project = await getAlbumProject(id);
    proof.status = b.action === "approve" ? "approved" : "changes";
    proof.decidedAt = now;
    proof.version = projectVersion(project);
    proof.note = s(b.note, 1500) || undefined;
    proof.clientName = name;
    await saveProof(id, proof);
    await inboxGallery(id, {
      kind: "album",
      title: b.action === "approve" ? `${name || "Klient"} zaakceptował(a) projekt albumu` : `${name || "Klient"} prosi o zmiany w albumie`,
      text: proof.note ?? (proof.comments.length ? `Uwagi do stron: ${proof.comments.length}` : undefined),
      en: {
        title: b.action === "approve" ? `${name || "Your client"} approved the album design` : `${name || "Your client"} asked for album changes`,
        text: proof.note ?? (proof.comments.length ? `Page comments: ${proof.comments.length}` : undefined),
      },
      url: `/panel/galeria/${id}?tab=album`,
    });
    const owner = await getOwnerContact(id).catch(() => null);
    if (owner) {
      // język maila = język galerii (polska galeria → polski mail)
      const en = (await getMeta(id).catch(() => null))?.lang === "en";
      const ok = b.action === "approve";
      await sendEmail({
        to: owner.email,
        subject: ok ? (en ? "✅ Album design approved" : "✅ Klient zaakceptował projekt albumu") : en ? "✏️ Client asked for album changes" : "✏️ Klient prosi o zmiany w albumie",
        html: emailLayout(
          ok ? (en ? "Album approved" : "Projekt albumu zaakceptowany") : en ? "Changes requested" : "Prośba o zmiany w albumie",
          [
            ok ? (en ? `${name || "Your client"} approved the album design. You can download the print files.` : `${name || "Klient"} zaakceptował(a) projekt albumu – możesz pobrać pliki do drukarni.`) : en ? `${name || "Your client"} asked for changes.` : `${name || "Klient"} prosi o zmiany w projekcie.`,
            ...(proof.note ? [`„${proof.note}”`] : []),
            ...(proof.comments.length ? [en ? `Comments on pages: ${proof.comments.length}.` : `Uwagi do stron: ${proof.comments.length}.`] : []),
          ],
          { label: en ? "Open the album" : "Otwórz album", url: `${siteUrl()}/panel/galeria/${id}?tab=album` },
        ),
      }).catch(() => undefined);
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Nieznana akcja." }, { status: 400 });
}
