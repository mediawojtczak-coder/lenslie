import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getUser } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/owner";
import { adminClient, isAdminEmail } from "@/lib/supabase/admin";
import { galleryPrefix, baseName, isValidGalleryId } from "@/lib/r2";
import { listKeys } from "@/lib/photos";
import { getMeta, saveMeta, hasAccess, accessCookieName, isExpired } from "@/lib/galleries";
import { purchase } from "@/lib/purchase";
import { startPayment } from "@/lib/checkout";
import { p24Enabled, newSessionId, saveOrder } from "@/lib/p24";
import { siteUrl } from "@/lib/email";
import { DEMO_GALLERY_ID } from "@/lib/demo";
import { cleanShipping } from "@/lib/print";
import {
  cleanItems,
  cleanPaper,
  newPhotoPrintId,
  photoPrintPrice,
  savePhotoPrintOrder,
  PHOTO_PRINT_SIZE,
  type PhotoPrintOrder,
} from "@/lib/photo-prints";

export const runtime = "nodejs";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

async function galleryNames(id: string) {
  const prefix = `${galleryPrefix(id)}web/`;
  return new Set((await listKeys(prefix)).map((k) => baseName(k.slice(prefix.length))));
}

// Odbitki 10×15 (tylko wersja polska): ustawienie dla klientów, zamówienie fotografa i zamówienie klienta galerii
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    action?: string;
    gallery?: string;
    client?: boolean;
    items?: unknown;
    paper?: unknown;
    shipping?: unknown;
    pay?: string;
    invoice?: unknown;
  } | null;
  if (!body) return bad("Nieprawidłowe dane.");
  const id = String(body.gallery ?? "");
  if (!isValidGalleryId(id)) return bad("Nie znaleziono galerii.", 404);

  // Na razie test tylko na koncie administratora (włączanie i zamówienia fotografa)
  if (body.action === "settings" || body.action === "order") {
    const { user } = await getUser();
    if (!user || !isAdminEmail(user.email)) return bad("Odbitki są jeszcze w testach.", 403);
  }

  // Fotograf: czy klienci mogą zamawiać odbitki w galerii
  if (body.action === "settings") {
    const denied = await requireOwner(id);
    if (denied) return denied;
    const meta = await getMeta(id);
    if (!meta) return bad("Nie znaleziono galerii.", 404);
    meta.prints = { ...(meta.prints ?? {}), client: Boolean(body.client) };
    await saveMeta(id, meta);
    return NextResponse.json({ ok: true, client: meta.prints.client });
  }

  const meta = await getMeta(id).catch(() => null);
  if (!meta) return bad("Nie znaleziono galerii.", 404);
  if (meta.lang === "en") return bad("Odbitki są dostępne tylko w polskich galeriach.");
  const items = cleanItems(body.items, await galleryNames(id));
  if (!items.ok) return bad(items.error);
  const sh = cleanShipping(body.shipping);
  if (!sh.ok) return bad(sh.error);
  const paper = cleanPaper(body.paper);
  const price = photoPrintPrice(items.count);
  const base = {
    id: newPhotoPrintId(),
    galleryId: id,
    title: meta.title ?? id,
    items: items.items,
    count: items.count,
    paper,
    subtotal: price.subtotal,
    discount: price.discount,
    price: price.total,
    shipping: sh.s,
    status: "draft" as const,
    createdAt: new Date().toISOString(),
  };
  const label = `odbitki ${PHOTO_PRINT_SIZE} × ${items.count} szt. – ${meta.title ?? id}`;

  // Fotograf zamawia w panelu: saldo albo Przelewy24 (jak druk albumu)
  if (body.action === "order") {
    const denied = await requireOwner(id);
    if (denied) return denied;
    const { user } = await getUser();
    if (!user) return bad("Zaloguj się ponownie.", 401);
    const order: PhotoPrintOrder = { ...base, by: "owner", uid: user.id, email: user.email ?? "" };
    await savePhotoPrintOrder(order);
    return purchase({
      req,
      user,
      amount: order.price,
      label,
      pay: body.pay,
      invoice: body.invoice,
      action: { action: "product", product: "photoprint", uid: user.id, orderId: order.id },
      returnPath: `/panel/galeria/${id}?tab=odbitki`,
      galleryId: id,
    });
  }

  // Klient zamawia w galerii (fotograf musi na to pozwolić); płatność Przelewy24 – trafia do Lenslie
  if (body.action === "client-order") {
    // ze sprzedażą zdjęć albo znakiem wodnym klient dostałby czyste odbitki nieopłaconych zdjęć – wtedy nie
    if (!meta.prints?.client || meta.sale?.enabled || meta.watermark?.enabled) return bad("W tej galerii nie można zamawiać odbitek.", 403);
    const store = await cookies();
    if (isExpired(meta) || !hasAccess(id, meta, store.get(accessCookieName(id))?.value)) return bad("Otwórz galerię, aby zamówić odbitki.", 403);
    if (!p24Enabled()) return bad("Płatności są chwilowo niedostępne.", 503);
    const db = adminClient();
    const owner = db ? (await db.from("galleries").select("owner_id").eq("id", id).maybeSingle()).data?.owner_id : null;
    if (!owner) return bad("Nie udało się rozpocząć płatności.", 500);
    const order: PhotoPrintOrder = { ...base, by: "client", uid: owner as string, email: sh.s.email.toLowerCase() };
    await savePhotoPrintOrder(order);
    const pay = {
      sessionId: newSessionId(),
      galleryId: id,
      ownerId: owner as string,
      email: order.email,
      amount: Math.round(order.price * 100),
      action: { action: "product" as const, product: "photoprint" as const, uid: owner as string, orderId: order.id },
      returnPath: `/galeria/${id === DEMO_GALLERY_ID ? "demo" : id}?odbitki=ok`,
      description: `Lenslie - ${label} (klient)`.replace(/[–—×]/g, "-").slice(0, 1024),
      status: "pending" as const,
      byClient: true,
      invoice: null,
      createdAt: new Date().toISOString(),
    };
    await saveOrder(pay);
    try {
      return NextResponse.json({ ok: true, redirect: await startPayment(pay, siteUrl(), "pl", null) });
    } catch {
      return bad("Bramka płatności nie przyjęła zamówienia. Spróbuj za chwilę.", 502);
    }
  }

  return bad("Nieprawidłowe dane.");
}
