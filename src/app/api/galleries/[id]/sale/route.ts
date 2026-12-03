import { NextResponse } from "next/server";
import { E } from "@/lib/api-lang";
import { getMeta, saveMeta } from "@/lib/galleries";
import { requireOwner } from "@/lib/owner";
import { cleanSale, getSaleOrder, saveSaleOrder, deleteSaleOrder } from "@/lib/sales";
import { mailDelivered, mailPaymentNoted, mailBonus } from "@/lib/sales-mail";
import { baseName, safeFileName } from "@/lib/r2";
import { getUser } from "@/lib/supabase/server";
import { stripeAllowed } from "@/lib/stripe";
import { getConnect } from "@/lib/stripe-connect";

export const runtime = "nodejs";

type Body =
  | { action: "save"; sale?: unknown }
  | { action: "limit"; max?: unknown; label?: unknown }
  | { action: "paid" | "deliver" | "reopen"; selection?: string }
  | { action: "paid-amount"; selection?: string; amount?: unknown }
  | { action: "bonus"; selection?: string; photos?: unknown; add?: unknown; notify?: boolean };

// Sprzedaż zdjęć: ustawienia pakietu i obsługa zamówień przez fotografa
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const denied = await requireOwner(id);
  if (denied) return denied;

  const body = (await req.json().catch(() => null)) as Body | null;
  const meta = await getMeta(id);
  if (!body || !meta) return NextResponse.json({ error: await E("Nieprawidłowe dane.") }, { status: 400 });

  if (body.action === "save") {
    const sale = cleanSale(body.sale);
    if (!sale) return NextResponse.json({ error: await E("Sprawdź liczbę zdjęć w pakiecie i cenę.") }, { status: 400 });
    // Cena w €/$/£ tylko w galerii angielskiej i z podłączonym kontem Stripe (płatność kartą)
    if (sale.cur) {
      const { user } = await getUser();
      const ready = meta.lang === "en" && stripeAllowed(user?.email) && user ? Boolean((await getConnect(user.id))?.ready) : false;
      if (!ready) return NextResponse.json({ error: "Connect your Stripe account first (My account › Client payments)." }, { status: 400 });
      if (sale.enabled && sale.extraPrice > 0 && sale.extraPrice < 0.5) return NextResponse.json({ error: "The minimum card price is 0.50." }, { status: 400 });
    }
    meta.sale = sale;
    await saveMeta(id, meta);
    return NextResponse.json({ ok: true, sale });
  }

  if (body.action === "limit") {
    const max = Math.floor(Number(body.max) || 0);
    if (max < 0 || max > 5000) return NextResponse.json({ error: await E("Sprawdź limit zdjęć.") }, { status: 400 });
    meta.pickLimit = max > 0 ? { max, label: String(body.label ?? "").trim().slice(0, 60) } : undefined;
    await saveMeta(id, meta);
    return NextResponse.json({ ok: true });
  }

  const selection = String(body.selection ?? "");
  const order = selection ? await getSaleOrder(id, selection) : null;
  if (!order) return NextResponse.json({ error: await E("Nie znaleziono zamówienia.") }, { status: 404 });
  const now = new Date().toISOString();

  // Fotograf zapisuje, ile klient już wpłacił (np. zaliczkę); pełna kwota = opłacone
  if (body.action === "paid-amount") {
    const amount = Math.round(Number(String(body.amount ?? "").replace(",", ".")) * 100) / 100;
    if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000) return NextResponse.json({ error: await E("Sprawdź kwotę wpłaty.") }, { status: 400 });
    const before = order.paidAmount ?? 0;
    order.paidAmount = amount;
    if (order.status === "ordered" && order.total > 0 && amount >= order.total) {
      order.status = "paid";
      order.paidAt = now;
    }
    await saveSaleOrder(id, order);
    // klient dostaje potwierdzenie, gdy wpłata wzrosła
    if (amount > before) await mailPaymentNoted(id, meta.title, order, meta.lang ?? "pl").catch(() => undefined);
    return NextResponse.json({ ok: true, order });
  }

  // Zdjęcia gratis od fotografa: bez dopłaty, poza pakietem; klient pobiera je razem z zamówieniem
  if (body.action === "bonus") {
    // photos – pełna lista gratisów z okna wyboru; add – pliki świeżo wgrane z komputera (dopisywane do obecnych)
    const base = Array.isArray(body.photos) ? (body.photos as unknown[]).map((x) => String(x).slice(0, 200)) : (order.bonus ?? []);
    const fresh = Array.isArray(body.add) ? (body.add as unknown[]).slice(0, 500).map((f) => baseName(safeFileName(String(f).slice(0, 200)))) : [];
    const raw = [...base, ...fresh].slice(0, 2000);
    const inOrder = new Set([...order.photos, ...(order.deliveredPhotos ?? [])]);
    // nazwy pochodzą z panelu fotografa; nieistniejące nazwy nic nie odblokowują (pobieranie idzie po plikach galerii)
    const bonus = [...new Set(raw)].filter((n) => n && !inOrder.has(n));
    const prev = new Set(order.bonus ?? []);
    const added = bonus.filter((n) => !prev.has(n));
    order.bonus = bonus.length ? bonus : undefined;
    order.bonusAt = bonus.length ? (added.length ? now : order.bonusAt) : undefined;
    await saveSaleOrder(id, order);
    // mail tylko o nowych gratisach i tylko, gdy klient może je już pobrać (zamówienie udostępnione)
    const ready = order.status === "delivered" || Boolean(order.deliveredPhotos?.length);
    if (body.notify === true && added.length && ready) await mailBonus(id, meta.title, order, added.length, meta.lang ?? "pl").catch(() => undefined);
    return NextResponse.json({ ok: true, bonus: order.bonus ?? [], mailed: Boolean(body.notify === true && added.length && ready) });
  }

  if (body.action === "paid") {
    order.status = "paid";
    order.paidAt = now;
    const wasPaid = (order.paidAmount ?? 0) >= order.total;
    order.paidAmount = order.total;
    await saveSaleOrder(id, order);
    if (!wasPaid && order.total > 0) await mailPaymentNoted(id, meta.title, order, meta.lang ?? "pl").catch(() => undefined);
    return NextResponse.json({ ok: true, order });
  }

  if (body.action === "deliver") {
    const first = order.status !== "delivered";
    order.status = "delivered";
    order.paidAt = order.paidAt ?? now;
    order.deliveredAt = now;
    await saveSaleOrder(id, order);
    if (first) await mailDelivered(id, meta.title, order, meta.lang ?? "pl");
    return NextResponse.json({ ok: true, order });
  }

  if (body.action === "reopen") {
    // cofnięcie domówienia przywraca poprzednie, już udostępnione zamówienie
    if (order.deliveredPhotos?.length && order.status !== "delivered") {
      order.photos = order.deliveredPhotos;
      order.deliveredPhotos = undefined;
      order.status = "delivered";
      order.round = Math.max(1, (order.round ?? 2) - 1);
      order.extra = 0;
      order.total = 0;
      await saveSaleOrder(id, order);
      return NextResponse.json({ ok: true });
    }
    await deleteSaleOrder(id, selection);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: await E("Nieznana operacja.") }, { status: 400 });
}
