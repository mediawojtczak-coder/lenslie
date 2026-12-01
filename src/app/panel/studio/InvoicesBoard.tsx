"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Settings = { vat: "zw" | "vat"; rate: "23" | "8" | "5"; exemptBasis: string; address1: string; address2: string; place: string };
type Ksef = { env: "prod" | "test" | "demo"; nip: string; checkedAt?: string } | null;
type Inv = { id: string; token: string; number: string; issueDate: string; buyer: string; email?: string; total: number; mailedAt?: string; ksef?: { state: string; ksefNumber?: string; error?: string; env: string } };
type Line = { name: string; qty: string; unit: string; price: string; vat: string };
type Prefill = { clientId?: string; name: string; email: string; line: string; price: string; saleDate: string } | null;

const zl = (n: number) => `${n.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio/faktury", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string; id?: string; ksef?: { state: string; ksefNumber?: string; error?: string } | null } | null) ?? { error: "Brak połączenia." };
}

function KsefPill({ k }: { k?: Inv["ksef"] }) {
  if (!k) return <span className="st-pill st-mute">poza KSeF</span>;
  if (k.state === "accepted") return <span className="st-pill st-ok">KSeF ✓{k.env !== "prod" ? " (test)" : ""}</span>;
  if (k.state === "pending") return <span className="st-pill st-wait">KSeF – przetwarza</span>;
  return (
    <span className="st-pill st-late" title={k.error}>
      KSeF – błąd
    </span>
  );
}

// Faktury w Studio: ustawienia, połączenie z KSeF, wystawianie i lista
export default function InvoicesBoard({ settings, ksef, sellerOk, invoices, prefill }: { settings: Settings; ksef: Ksef; sellerOk: boolean; invoices: Inv[]; prefill: Prefill }) {
  const router = useRouter();
  const [s, setS] = useState(settings);
  const [kf, setKf] = useState({ nip: "", token: "", env: "prod" });
  const [open, setOpen] = useState<"" | "settings" | "ksef" | "new">(prefill ? "new" : !settings.address1 ? "settings" : "");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const blank: Line = { name: "", qty: "1", unit: "usł.", price: "", vat: settings.rate };
  const [f, setF] = useState({
    name: prefill?.name ?? "",
    nip: "",
    address1: "",
    address2: "",
    email: prefill?.email ?? "",
    issueDate: today(),
    saleDate: prefill?.saleDate || today(),
    paid: true,
    paidDate: today(),
    dueDate: "",
    sendKsef: true,
  });
  const [lines, setLines] = useState<Line[]>([prefill ? { ...blank, name: prefill.line, price: prefill.price } : blank]);
  const run = async (key: string, body: Record<string, unknown>, ok: string) => {
    setBusy(key);
    setErr("");
    setMsg("");
    const d = await post(body);
    setBusy("");
    if (!d.ok) return setErr(d.error ?? "Nie udało się."), false;
    setMsg(ok);
    router.refresh();
    return d;
  };

  return (
    <>
      <div className="st-tiles">
        <div className="st-tile">
          <b>{invoices.length}</b>
          <span>faktur</span>
        </div>
        <div className="st-tile">
          <b>{zl(invoices.filter((i) => i.issueDate.startsWith(today().slice(0, 4))).reduce((a, i) => a + i.total, 0))}</b>
          <span>wystawione w {today().slice(0, 4)}</span>
        </div>
        <div className="st-tile">
          <b>{ksef ? "Połączono" : "Nie"}</b>
          <span>KSeF{ksef && ksef.env !== "prod" ? " (test)" : ""}</span>
        </div>
        <div className="st-tile">
          <b>{settings.vat === "zw" ? "zw." : `${settings.rate}%`}</b>
          <span>{settings.vat === "zw" ? "zwolniony z VAT" : "płatnik VAT"}</span>
        </div>
      </div>

      {!sellerOk && <p className="st-err">Najpierw uzupełnij nazwę firmy i NIP w zakładce „Dane i umowy”.</p>}

      <div className="st-actions" style={{ margin: "0 0 14px" }}>
        <button type="button" className="st-btn" onClick={() => setOpen(open === "new" ? "" : "new")}>
          + Wystaw fakturę
        </button>
        <button type="button" className="st-btn ghost" onClick={() => setOpen(open === "settings" ? "" : "settings")}>
          Ustawienia faktur
        </button>
        <button type="button" className="st-btn ghost" onClick={() => setOpen(open === "ksef" ? "" : "ksef")}>
          {ksef ? "KSeF ✓" : "Połącz z KSeF"}
        </button>
      </div>

      {open === "settings" && (
        <div className="st-card st-form" style={{ maxWidth: 640, marginBottom: 14 }}>
          <h2>Ustawienia faktur</h2>
          <label>Status VAT</label>
          <select value={s.vat} onChange={(e) => setS({ ...s, vat: e.target.value as Settings["vat"] })}>
            <option value="zw">Zwolniony z VAT (faktury „zw.”)</option>
            <option value="vat">Czynny płatnik VAT</option>
          </select>
          {s.vat === "zw" ? (
            <>
              <label>Podstawa zwolnienia (pojawi się na fakturze)</label>
              <input value={s.exemptBasis} onChange={(e) => setS({ ...s, exemptBasis: e.target.value })} />
            </>
          ) : (
            <>
              <label>Domyślna stawka VAT</label>
              <select value={s.rate} onChange={(e) => setS({ ...s, rate: e.target.value as Settings["rate"] })}>
                <option value="23">23%</option>
                <option value="8">8%</option>
                <option value="5">5%</option>
              </select>
            </>
          )}
          <label>Adres firmy – ulica i numer</label>
          <input value={s.address1} onChange={(e) => setS({ ...s, address1: e.target.value })} placeholder="ul. Kwiatowa 5/2" />
          <label>Kod pocztowy i miejscowość</label>
          <input value={s.address2} onChange={(e) => setS({ ...s, address2: e.target.value })} placeholder="63-400 Ostrów Wielkopolski" />
          <label>Miejsce wystawienia (nieobowiązkowo)</label>
          <input value={s.place} onChange={(e) => setS({ ...s, place: e.target.value })} placeholder="Ostrów Wielkopolski" />
          <div className="st-actions">
            <button type="button" className="st-btn" disabled={busy === "set"} onClick={async () => (await run("set", { action: "settings", settings: s }, "Zapisano ustawienia.")) && setOpen("")}>
              Zapisz
            </button>
          </div>
        </div>
      )}

      {open === "ksef" && (
        <div className="st-card st-form" style={{ maxWidth: 640, marginBottom: 14 }}>
          <h2>KSeF – Krajowy System e-Faktur</h2>
          {ksef ? (
            <>
              <p style={{ marginTop: 0 }}>
                Połączono z KSeF{ksef.env !== "prod" ? " (środowisko testowe)" : ""} dla NIP {ksef.nip}. Nowe faktury mogą od razu trafiać do KSeF i dostają numer KSeF oraz kod QR.
              </p>
              <button type="button" className="st-del" onClick={() => confirm("Odłączyć KSeF? Faktury już wysłane zostają w KSeF.") && run("off", { action: "ksef-off" }, "Odłączono KSeF.")}>
                Odłącz KSeF
              </button>
            </>
          ) : (
            <>
              <p className="hint-inline" style={{ marginTop: 0 }}>
                Wygeneruj token w bezpłatnej Aplikacji Podatnika KSeF (ap.ksef.mf.gov.pl → Tokeny → Generuj token) z uprawnieniem do wystawiania faktur i wklej go tutaj. Lenslie przechowuje go zaszyfrowany i używa tylko do wysyłania Twoich faktur. Faktur dla osób prywatnych nie musisz wysyłać do KSeF – dla firm od 2027 r. to obowiązek.
              </p>
              <label>NIP</label>
              <input value={kf.nip} onChange={(e) => setKf({ ...kf, nip: e.target.value })} inputMode="numeric" placeholder="10 cyfr" />
              <label>Token KSeF</label>
              <input value={kf.token} onChange={(e) => setKf({ ...kf, token: e.target.value })} placeholder="wklej token" autoComplete="off" />
              <label>Środowisko</label>
              <select value={kf.env} onChange={(e) => setKf({ ...kf, env: e.target.value })}>
                <option value="prod">Produkcyjne – prawdziwe faktury</option>
                <option value="test">Testowe – do wypróbowania (bez skutków prawnych)</option>
              </select>
              <div className="st-actions">
                <button type="button" className="st-btn" disabled={busy === "kc"} onClick={async () => (await run("kc", { action: "ksef-connect", ...kf }, "Połączono z KSeF ✓")) && setOpen("")}>
                  {busy === "kc" ? "Łączę z KSeF…" : "Połącz i sprawdź"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {open === "new" && (
        <div className="st-card st-form fv-new" style={{ marginBottom: 14 }}>
          <h2>Nowa faktura</h2>
          <div className="st-two">
            <div>
              <label>Nabywca – imię i nazwisko albo firma</label>
              <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </div>
            <div>
              <label>NIP nabywcy (tylko firma)</label>
              <input value={f.nip} onChange={(e) => setF({ ...f, nip: e.target.value })} inputMode="numeric" />
            </div>
          </div>
          <div className="st-two">
            <div>
              <label>Adres – ulica i numer</label>
              <input value={f.address1} onChange={(e) => setF({ ...f, address1: e.target.value })} />
            </div>
            <div>
              <label>Kod i miejscowość</label>
              <input value={f.address2} onChange={(e) => setF({ ...f, address2: e.target.value })} />
            </div>
          </div>
          <label>E-mail nabywcy (wyślesz mu fakturę)</label>
          <input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} type="email" />
          <label>Pozycje</label>
          {lines.map((l, i) => (
            <div className={settings.vat === "vat" ? "fv-line vat" : "fv-line"} key={i}>
              <input value={l.name} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Nazwa usługi" />
              <input value={l.qty} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} inputMode="decimal" aria-label="Ilość" />
              <input value={l.unit} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))} aria-label="Jednostka" />
              <input value={l.price} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} inputMode="decimal" placeholder={settings.vat === "vat" ? "Cena netto" : "Cena"} />
              {settings.vat === "vat" && (
                <select value={l.vat} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, vat: e.target.value } : x)))} aria-label="Stawka VAT">
                  {["23", "8", "5", "0", "zw"].map((r) => (
                    <option key={r} value={r}>
                      {r === "zw" ? "zw." : `${r}%`}
                    </option>
                  ))}
                </select>
              )}
              {lines.length > 1 && (
                <button type="button" className="st-x" onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label="Usuń pozycję">
                  ×
                </button>
              )}
            </div>
          ))}
          <button type="button" className="sv-add" onClick={() => setLines([...lines, blank])}>
            + Dodaj pozycję
          </button>
          <div className="st-three" style={{ marginTop: 12 }}>
            <div>
              <label>Data wystawienia</label>
              <input type="date" value={f.issueDate} onChange={(e) => setF({ ...f, issueDate: e.target.value })} />
            </div>
            <div>
              <label>Data sprzedaży</label>
              <input type="date" value={f.saleDate} onChange={(e) => setF({ ...f, saleDate: e.target.value })} />
            </div>
            <div>
              <label>{f.paid ? "Zapłacono dnia" : "Termin płatności"}</label>
              <input type="date" value={f.paid ? f.paidDate : f.dueDate} onChange={(e) => setF(f.paid ? { ...f, paidDate: e.target.value } : { ...f, dueDate: e.target.value })} />
            </div>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input type="checkbox" checked={f.paid} onChange={(e) => setF({ ...f, paid: e.target.checked })} style={{ width: "auto", margin: 0 }} /> Już zapłacona
          </label>
          {ksef && (
            <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input type="checkbox" checked={f.sendKsef} onChange={(e) => setF({ ...f, sendKsef: e.target.checked })} style={{ width: "auto", margin: 0 }} /> Wyślij do KSeF{ksef.env !== "prod" ? " (testowe)" : ""}
            </label>
          )}
          <div className="st-actions">
            <button
              type="button"
              className="st-btn"
              disabled={busy === "new" || !sellerOk}
              onClick={async () => {
                const d = await run(
                  "new",
                  {
                    action: "create",
                    clientId: prefill?.clientId,
                    buyer: { name: f.name, nip: f.nip, address1: f.address1, address2: f.address2, email: f.email },
                    lines,
                    issueDate: f.issueDate,
                    saleDate: f.saleDate,
                    paidDate: f.paid ? f.paidDate : "",
                    dueDate: f.paid ? "" : f.dueDate,
                    ksef: f.sendKsef,
                  },
                  "Faktura wystawiona.",
                );
                if (d && typeof d === "object") {
                  if (d.ksef?.state === "accepted") setMsg(`Faktura wystawiona i przyjęta w KSeF: ${d.ksef.ksefNumber}`);
                  else if (d.ksef?.state === "pending") setMsg("Faktura wystawiona – KSeF jeszcze ją przetwarza. Sprawdź status za chwilę.");
                  else if (d.ksef) setErr(`Faktura zapisana, ale KSeF ją odrzucił: ${d.ksef.error ?? ""}`);
                  setOpen("");
                }
              }}
            >
              {busy === "new" ? (ksef && f.sendKsef ? "Wysyłam do KSeF…" : "Chwila…") : "Wystaw fakturę"}
            </button>
          </div>
        </div>
      )}

      {msg && <p className="st-msg">{msg}</p>}
      {err && <p className="st-err">{err}</p>}

      {invoices.length > 0 ? (
        <div className="st-list">
          <div className="st-row fv-row head">
            <span>Faktura</span>
            <span>Kwota</span>
            <span>KSeF</span>
            <span />
          </div>
          {invoices.map((i) => (
            <div className="st-row fv-row" key={i.id}>
              <span>
                nr {i.number}
                <small>
                  {i.buyer} · {i.issueDate.split("-").reverse().join(".")}
                  {i.mailedAt ? " · wysłana mailem" : ""}
                  {i.ksef?.ksefNumber ? ` · ${i.ksef.ksefNumber}` : ""}
                </small>
              </span>
              <span>{zl(i.total)}</span>
              <span>
                <KsefPill k={i.ksef} />
              </span>
              <span className="vb-acts">
                <a className="st-text" href={`/faktura/${i.token}`} target="_blank" rel="noreferrer">
                  Podgląd / PDF
                </a>
                <button type="button" className="st-text" disabled={busy === i.id} onClick={() => run(i.id, { action: "mail", id: i.id, email: i.email || prompt("E-mail nabywcy:") || "" }, "Wysłano fakturę mailem.")}>
                  Wyślij
                </button>
                {ksef && i.ksef?.state !== "accepted" && (
                  <button type="button" className="st-text" disabled={busy === i.id} onClick={() => run(i.id, { action: "ksef-send", id: i.id }, i.ksef?.state === "pending" ? "Sprawdzono status w KSeF." : "Wysłano do KSeF.")}>
                    {i.ksef?.state === "pending" ? "Sprawdź KSeF" : "Do KSeF"}
                  </button>
                )}
                {(!i.ksef || i.ksef.state === "error" || i.ksef.state === "rejected") && (
                  <button type="button" className="st-del" disabled={busy === i.id} onClick={() => confirm(`Usunąć fakturę ${i.number}?`) && run(i.id, { action: "delete", id: i.id }, "Usunięto.")}>
                    Usuń
                  </button>
                )}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="st-card st-empty">
          <p>Nie masz jeszcze faktur w Studio.</p>
          <p className="hint-inline">Wystaw fakturę klientowi – dostanie link do faktury, którą wydrukuje albo zapisze jako PDF. Po połączeniu z KSeF faktury trafią tam automatycznie.</p>
        </div>
      )}
    </>
  );
}
