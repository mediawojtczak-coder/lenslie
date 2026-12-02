import { NextResponse } from "next/server";
import { requireOwner } from "@/lib/owner";
import { getMeta } from "@/lib/galleries";
import { getAlbumProject } from "@/lib/albums";
import { ensureProof, saveProof, projectVersion, getProof } from "@/lib/album-proof";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getUser } from "@/lib/supabase/server";
import { getUserBrand } from "@/lib/profiles";

export const runtime = "nodejs";

// Fotograf: link do projektu albumu dla klienta, wysyłka mailem, nowa wersja
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await requireOwner(id);
  if (denied) return denied;
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const project = await getAlbumProject(id);
  if (!project?.spreads?.length) return NextResponse.json({ error: "Najpierw ułóż album." }, { status: 400 });
  const proof = await ensureProof(id, project);
  const link = `${siteUrl()}/album/${proof.token}`;
  const en = (await getMeta(id).catch(() => null))?.lang === "en";

  if (b.action === "link") return NextResponse.json({ ok: true, url: link });

  if (b.action === "send") {
    const to = String(b.email ?? "").trim().toLowerCase().slice(0, 120);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return NextResponse.json({ error: en ? "Enter the client's email." : "Wpisz e-mail klienta." }, { status: 400 });
    const { user } = await getUser();
    const brand = user ? await getUserBrand(user.id).catch(() => null) : null;
    const from = brand?.studioName || (en ? "Your photographer" : "Twój fotograf");
    const note = String(b.message ?? "").trim().slice(0, 600);
    const ok = await sendEmail({
      to,
      subject: en ? `Your album design is ready – ${from}` : `Projekt Waszego albumu – ${from}`,
      fromName: `${from} ${en ? "via" : "przez"} Lenslie`,
      replyTo: user?.email ?? undefined,
      html: emailLayout(
        en ? "Your album design is ready" : "Projekt albumu gotowy",
        en
          ? [...(note ? [note] : []), `${from} has prepared the design of your album. Flip through the spreads, leave comments on any page and approve it when you're happy – only then it goes to print.`]
          : [...(note ? [note] : []), `${from} przygotował(a) projekt Waszego albumu. Przejrzyjcie rozkładówki, dodajcie uwagi do wybranych stron, a gdy wszystko się podoba – zaakceptujcie projekt. Dopiero wtedy album pójdzie do druku.`],
        { label: en ? "View the album" : "Zobacz album", url: link },
      ),
    }).catch(() => false);
    if (!ok) return NextResponse.json({ error: en ? "Could not send the email." : "Nie udało się wysłać maila." }, { status: 502 });
    // każde wysłanie = aktualna wersja projektu do akceptacji
    const v = projectVersion(project);
    await saveProof(id, { ...proof, sentAt: new Date().toISOString(), sentTo: to, ...(v !== proof.version ? { version: v, status: "sent", decidedAt: undefined } : {}) });
    return NextResponse.json({ ok: true });
  }

  if (b.action === "reset") {
    await saveProof(id, { ...proof, status: "sent", version: projectVersion(project), decidedAt: undefined, note: undefined });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Nieznana akcja." }, { status: 400 });
}

// Stan projektu u klienta (dla panelu)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await requireOwner(id);
  if (denied) return denied;
  const [proof, project] = await Promise.all([getProof(id), getAlbumProject(id)]);
  if (!proof) return NextResponse.json({ proof: null });
  return NextResponse.json({ proof: { ...proof, url: `${siteUrl()}/album/${proof.token}`, current: proof.version === projectVersion(project) } });
}
