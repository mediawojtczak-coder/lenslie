import { errFor } from "@/lib/studio-err";
import { getLang } from "@/lib/lang-server";
import { isUnlocked } from "@/lib/studio-lock";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, getSettings, saveSettings, type StudioSettings } from "@/lib/studio";
import { buildFa3, invoiceTotals, type InvoiceLine } from "@/lib/ksef-xml";
import { ksefLogin, ksefSend, ksefInvoiceStatus, sealSecret, openSecret, type KsefEnv } from "@/lib/ksef";
import { getInvoice, saveInvoice, deleteInvoice, newInvoiceId, newInvoiceToken, type StudioInvoice, type InvoiceSettings } from "@/lib/studio-invoices";
import { getPayout } from "@/lib/sales";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getUserBrand } from "@/lib/profiles";

export const runtime = "nodejs";
export const maxDuration = 60;

const str = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
function nipOk(raw: string) {
  const d = raw.replace(/\D/g, "");
  if (d.length !== 10) return false;
  const w = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  return w.reduce((s, x, i) => s + x * Number(d[i]), 0) % 11 === Number(d[9]);
}
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });

async function sendToKsef(inv: StudioInvoice, set: InvoiceSettings) {
  const k = set.ksef!;
  try {
    const r = await ksefSend(k.env, k.nip, openSecret(k.token), inv.xml);
    inv.ksef = { env: k.env, state: r.state, ksefNumber: r.ksefNumber, error: r.error, sessionRef: r.sessionRef, invoiceRef: r.invoiceRef, sentAt: new Date().toISOString() };
  } catch (e) {
    inv.ksef = { env: k.env, state: "error", error: e instanceof Error ? e.message : "Błąd połączenia z KSeF.", sentAt: new Date().toISOString() };
  }
}

// Faktury w Studio: ustawienia, KSeF, wystawianie, wysyłka do klienta
export async function POST(req: Request) {
  const E = errFor(await getLang());
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) return NextResponse.json({ error: E("Brak dostępu.") }, { status: 403 });
  if (!(await isUnlocked(user.id))) return NextResponse.json({ error: E("Studio jest zablokowane – odśwież stronę i podaj PIN albo kod.") }, { status: 423 });
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const action = str(b.action, 30);
  const settings: StudioSettings = (await getSettings(user.id)) ?? { seller: { name: "", address: "", nip: "", email: user.email ?? "", phone: "" } };
  const inv0: InvoiceSettings = settings.invoices ?? { vat: "zw", rate: "23", exemptBasis: "art. 113 ust. 1 ustawy o VAT", address1: "", address2: "", place: "" };

  if (action === "settings") {
    const s = (b.settings ?? {}) as Record<string, unknown>;
    const next: InvoiceSettings = {
      ...inv0,
      vat: s.vat === "vat" ? "vat" : "zw",
      rate: s.rate === "8" || s.rate === "5" ? s.rate : "23",
      exemptBasis: str(s.exemptBasis, 200) || "art. 113 ust. 1 ustawy o VAT",
      address1: str(s.address1, 120),
      address2: str(s.address2, 120),
      place: str(s.place, 60),
    };
    await saveSettings(user.id, { ...settings, invoices: next });
    return NextResponse.json({ ok: true });
  }

  if (action === "ksef-connect") {
    const env: KsefEnv = b.env === "test" || b.env === "demo" ? b.env : "prod";
    const nip = str(b.nip, 15).replace(/\D/g, "");
    const token = str(b.token, 400);
    if (!nipOk(nip)) return NextResponse.json({ error: E("Podaj poprawny NIP.") }, { status: 400 });
    if (token.length < 20) return NextResponse.json({ error: E("Wklej token KSeF (wygenerujesz go w Aplikacji Podatnika KSeF).") }, { status: 400 });
    try {
      await ksefLogin(env, nip, token);
    } catch (e) {
      return NextResponse.json({ error: `Nie udało się połączyć z KSeF: ${e instanceof Error ? e.message : ""}. Sprawdź NIP i token (uprawnienie do wystawiania faktur).` }, { status: 400 });
    }
    await saveSettings(user.id, { ...settings, invoices: { ...inv0, ksef: { on: true, env, nip, token: sealSecret(token), checkedAt: new Date().toISOString() } } });
    return NextResponse.json({ ok: true });
  }

  if (action === "ksef-off") {
    await saveSettings(user.id, { ...settings, invoices: { ...inv0, ksef: undefined } });
    return NextResponse.json({ ok: true });
  }

  if (action === "create") {
    const nip = (inv0.ksef?.nip || settings.seller.nip || "").replace(/\D/g, "");
    if (!settings.seller.name || !nipOk(nip)) return NextResponse.json({ error: E("Uzupełnij nazwę firmy i NIP w „Dane i umowy”.") }, { status: 400 });
    if (!inv0.address1 || !inv0.address2) return NextResponse.json({ error: E("Uzupełnij adres firmy w ustawieniach faktur.") }, { status: 400 });
    const by = (b.buyer ?? {}) as Record<string, unknown>;
    const buyer = { name: str(by.name, 160), nip: str(by.nip, 15).replace(/\D/g, "") || undefined, address1: str(by.address1, 120) || undefined, address2: str(by.address2, 120) || undefined, email: str(by.email, 120).toLowerCase() || undefined };
    if (buyer.name.length < 3) return NextResponse.json({ error: E("Podaj nabywcę (imię i nazwisko albo firmę).") }, { status: 400 });
    if (buyer.nip && !nipOk(buyer.nip)) return NextResponse.json({ error: E("NIP nabywcy jest niepoprawny.") }, { status: 400 });
    const rawLines = Array.isArray(b.lines) ? (b.lines as Record<string, unknown>[]).slice(0, 30) : [];
    const lines: InvoiceLine[] = rawLines
      .map((l) => ({
        name: str(l.name, 250),
        qty: Math.max(0.01, Math.round(Number(String(l.qty ?? 1).replace(",", ".")) * 100) / 100 || 1),
        unit: str(l.unit, 10) || "usł.",
        price: Math.round(Number(String(l.price ?? "").replace(",", ".")) * 100) / 100,
        vat: inv0.vat === "zw" ? ("zw" as const) : (["23", "8", "5", "0", "zw"].includes(String(l.vat)) ? String(l.vat) : inv0.rate) as InvoiceLine["vat"],
      }))
      .filter((l) => l.name && l.price > 0);
    if (!lines.length) return NextResponse.json({ error: E("Dodaj co najmniej jedną pozycję z ceną.") }, { status: 400 });
    const issueDate = isDate(str(b.issueDate, 10)) ? str(b.issueDate, 10) : today();
    const saleDate = isDate(str(b.saleDate, 10)) ? str(b.saleDate, 10) : issueDate;
    const paidDate = isDate(str(b.paidDate, 10)) ? str(b.paidDate, 10) : null;
    const dueDate = !paidDate && isDate(str(b.dueDate, 10)) ? str(b.dueDate, 10) : undefined;
    const payout = await getPayout(user.id).catch(() => null);
    // numeracja: kolejny numer w miesiącu, np. 3/12/2026
    const ym = issueDate.slice(0, 7);
    const no = (inv0.counters?.[ym] ?? 0) + 1;
    const number = `${no}/${ym.slice(5)}/${ym.slice(0, 4)}`;
    const data = {
      number,
      issueDate,
      saleDate,
      place: inv0.place || undefined,
      seller: { nip, name: settings.seller.name, address1: inv0.address1, address2: inv0.address2, email: settings.seller.email || undefined, phone: settings.seller.phone || undefined },
      buyer,
      lines,
      exemptBasis: inv0.exemptBasis,
      paid: paidDate ? { date: paidDate } : null,
      dueDate,
      bankAccount: payout?.account?.replace(/\s/g, "") || undefined,
    };
    const inv: StudioInvoice = {
      id: newInvoiceId(),
      uid: user.id,
      token: newInvoiceToken(),
      clientId: str(b.clientId, 40) || undefined,
      ...data,
      xml: buildFa3(data),
      total: invoiceTotals(data).gross,
      createdAt: new Date().toISOString(),
    };
    await saveSettings(user.id, { ...settings, invoices: { ...inv0, counters: { ...inv0.counters, [ym]: no } } });
    if (inv0.ksef?.on && b.ksef !== false) await sendToKsef(inv, inv0);
    await saveInvoice(inv, true);
    return NextResponse.json({ ok: true, id: inv.id, ksef: inv.ksef ?? null });
  }

  const inv = await getInvoice(user.id, str(b.id, 40));
  if (!inv) return NextResponse.json({ error: E("Nie znaleziono faktury.") }, { status: 404 });

  if (action === "ksef-send") {
    if (!inv0.ksef?.on) return NextResponse.json({ error: E("Najpierw połącz konto z KSeF.") }, { status: 400 });
    if (inv.ksef?.state === "accepted") return NextResponse.json({ error: E("Ta faktura jest już w KSeF.") }, { status: 400 });
    if (inv.ksef?.state === "pending" && inv.ksef.sessionRef && inv.ksef.invoiceRef) {
      try {
        const access = await ksefLogin(inv0.ksef.env, inv0.ksef.nip, openSecret(inv0.ksef.token));
        const st = await ksefInvoiceStatus(inv0.ksef.env, access, inv.ksef.sessionRef, inv.ksef.invoiceRef, 3);
        inv.ksef = { ...inv.ksef, ...st };
      } catch (e) {
        inv.ksef = { ...inv.ksef, error: e instanceof Error ? e.message : "Błąd KSeF." };
      }
    } else await sendToKsef(inv, inv0);
    await saveInvoice(inv);
    return NextResponse.json({ ok: true, ksef: inv.ksef });
  }

  if (action === "mail") {
    const to = str(b.email, 120).toLowerCase() || inv.buyer.email;
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return NextResponse.json({ error: E("Podaj e-mail nabywcy.") }, { status: 400 });
    const brand = await getUserBrand(user.id).catch(() => null);
    const from = brand?.studioName || settings.seller.name;
    const ok = await sendEmail({
      to,
      subject: `Faktura ${inv.number} – ${from}`,
      fromName: `${from} przez Lenslie`,
      replyTo: settings.seller.email || user.email || undefined,
      html: emailLayout(
        `Faktura ${inv.number}`,
        [`Dzień dobry,`, `w załączonym linku znajdziesz fakturę nr ${inv.number} od ${from}. Możesz ją wydrukować albo zapisać jako PDF.`, ...(inv.ksef?.ksefNumber ? [`Numer faktury w KSeF: ${inv.ksef.ksefNumber}.`] : [])],
        { label: "Zobacz fakturę", url: `${siteUrl()}/faktura/${inv.token}` },
      ),
    });
    if (!ok) return NextResponse.json({ error: E("Nie udało się wysłać maila.") }, { status: 502 });
    inv.mailedAt = new Date().toISOString();
    if (!inv.buyer.email) inv.buyer.email = to;
    await saveInvoice(inv);
    return NextResponse.json({ ok: true });
  }

  if (action === "delete") {
    if (inv.ksef?.state === "accepted" || inv.ksef?.state === "pending") return NextResponse.json({ error: E("Faktury wysłanej do KSeF nie można usunąć – trzeba wystawić korektę.") }, { status: 400 });
    await deleteInvoice(inv);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: E("Nieznana akcja.") }, { status: 400 });
}

