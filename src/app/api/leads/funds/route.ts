import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { leadsUser } from "@/lib/leads-auth";
import { getFunds, changeFunds, updateLedger } from "@/lib/leads";
import { addEntries, zlFromGr } from "@/lib/wallet";
import { notifyAdmins } from "@/lib/email";
import { pushAdmins } from "@/lib/admin-push";

export const runtime = "nodejs";

// Środki z poleceń: wypłata na konto albo przeniesienie do salda Lenslie
export async function POST(req: Request) {
  const a = await leadsUser(false);
  if ("err" in a) return a.err;
  const { user } = a;
  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const f = await getFunds(user.id);
  const amount = Math.min(f.balance, Math.round(Number(b.amount ?? f.balance / 100) * 100));
  if (!(amount > 0)) return NextResponse.json({ error: "Brak środków do wypłaty." }, { status: 400 });
  const ref = randomBytes(5).toString("hex");

  if (b.action === "wallet") {
    const ok = await changeFunds(user.id, { type: "wallet", amount: -amount, desc: "Przeniesione do salda Lenslie", ref: `w-${ref}` });
    if (!ok) return NextResponse.json({ error: "Brak środków." }, { status: 400 });
    await addEntries(user.id, [{ type: "bonus", amount, description: "Środki z poleceń", ref: `leadfunds-${ref}` }]);
    await updateLedger((g) => void g.toWallet.push({ uid: user.id, amount, at: new Date().toISOString() }));
    return NextResponse.json({ ok: true });
  }

  if (b.action !== "payout") return NextResponse.json({ error: "Nieznana operacja." }, { status: 400 });
  const account = String(b.account ?? "").replace(/[\s-]/g, "").toUpperCase().replace(/^PL/, "");
  if (!/^\d{26}$/.test(account)) return NextResponse.json({ error: "Wpisz numer konta (26 cyfr)." }, { status: 400 });
  const kind = b.kind === "rachunek" ? "rachunek" : "firma";
  const company = String(b.company ?? "").trim().slice(0, 120);
  const nip = String(b.nip ?? "").replace(/\D/g, "");
  const address = String(b.address ?? "").trim().slice(0, 200);
  if (company.length < 3) return NextResponse.json({ error: kind === "firma" ? "Wpisz nazwę firmy." : "Wpisz imię i nazwisko." }, { status: 400 });
  if (kind === "firma" && nip.length !== 10) return NextResponse.json({ error: "Wpisz NIP (10 cyfr)." }, { status: 400 });
  if (address.length < 5) return NextResponse.json({ error: "Wpisz adres." }, { status: 400 });

  const ok = await changeFunds(user.id, { type: "payout", amount: -amount, desc: "Wypłata na konto (zlecona)", ref: `p-${ref}` });
  if (!ok) return NextResponse.json({ error: "Brak środków." }, { status: 400 });
  const pretty = `PL ${account.replace(/(\d{2})(\d{4})(\d{4})(\d{4})(\d{4})(\d{4})(\d{4})/, "$1 $2 $3 $4 $5 $6 $7")}`;
  await updateLedger((g) =>
    void g.payouts.unshift({ id: ref, uid: user.id, email: user.email ?? "", amount, at: new Date().toISOString(), account: pretty, kind, company, nip, address, status: "requested" }),
  );
  await pushAdmins(`💸 Wypłata z poleceń: ${zlFromGr(amount)}`, `${company} – ${user.email}`, "/admin#polecenia").catch(() => undefined);
  await notifyAdmins(`Polecenia: prośba o wypłatę ${zlFromGr(amount)}`, "Wypłata środków z poleceń", [
    `Kwota: ${zlFromGr(amount)}. Konto: ${pretty}.`,
    `${kind === "firma" ? `Firma: ${company}, NIP ${nip}` : `Osoba bez firmy (rachunek): ${company}`}, ${address}. E-mail: ${user.email}.`,
    kind === "firma" ? "Przed przelewem poproś o fakturę na Lenslie." : "Do przelewu potrzebny jest rachunek podpisany przez fotografa (bez firmy).",
    "Po przelewie kliknij „Wypłacone” w panelu administratora (sekcja Polecenia).",
  ]).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
