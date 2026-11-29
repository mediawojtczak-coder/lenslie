"use client";

import { useState } from "react";
import PhotoPrintsOrder from "@/components/PhotoPrintsOrder";
import PayButtons from "@/components/PayButtons";
import type { Billing } from "@/lib/billing";
import { DEFAULT_OWN, OWN_FEE, zl, PAPER_LABEL, type OwnMethod, type OwnPrints, type PhotoPaper } from "@/lib/photo-prints-prices";

export type OwnOrderView = {
  id: string;
  createdAt: string;
  count: number;
  price: number;
  fee: number;
  feePaid: boolean;
  status: string;
  // dane widoczne dopiero po opłaceniu prowizji
  paper?: PhotoPaper;
  items?: { name: string; qty: number }[];
  client?: { name: string; phone: string; email: string };
  method?: string;
  address?: string;
};

// Zakładka „Odbitki” w panelu galerii (tylko po polsku, na razie test na koncie administratora)
export default function PhotoPrintsTab({
  id,
  photos,
  selections,
  clientOn,
  mode: mode0,
  own: own0,
  orders: orders0,
  blocked,
  watermark,
  balance,
  billing,
}: {
  id: string;
  photos: { name: string; url: string; fileName: string }[];
  selections: { id: string; name: string; photos: string[] }[];
  clientOn: boolean;
  mode: "lenslie" | "own";
  own: OwnPrints | null;
  orders: OwnOrderView[];
  blocked: string | null; // np. sprzedaż zdjęć w galerii
  watermark: boolean; // znak wodny: Lenslie nie drukuje dla klienta (dostałby czyste zdjęcia), fotograf sam – może
  balance: number;
  billing: Billing;
}) {
  const [on, setOn] = useState(clientOn);
  const [mode, setMode] = useState(mode0);
  const [own, setOwn] = useState<OwnPrints>(own0 ?? DEFAULT_OWN);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [orders, setOrders] = useState(orders0);

  async function api(body: Record<string, unknown>) {
    const res = await fetch("/api/photo-prints", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gallery: id, ...body }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Nie udało się zapisać.");
    return data;
  }
  async function save(patch: Record<string, unknown>, okMsg = "") {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const data = await api({ action: "settings", ...patch });
      setOn(Boolean(data.client));
      setMode(data.mode === "own" ? "own" : "lenslie");
      if (data.own) setOwn(data.own);
      if (okMsg) setMsg(okMsg);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Nie udało się zapisać.");
    } finally {
      setBusy(false);
    }
  }

  const setM = (i: number, patch: Partial<OwnMethod>) => setOwn({ ...own, methods: own.methods.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const lenslieBlocked = mode === "lenslie" && watermark ? "W tej galerii jest znak wodny, więc druk przez Lenslie dla klienta jest niedostępny (klient dostałby czyste odbitki). Możesz sprzedawać odbitki sam." : null;

  return (
    <>
      <section className="settings-card">
        <p className="fs-kicker">Odbitki 10×15</p>
        <h2>Odbitki dla klienta</h2>
        <p className="hint-inline">W galerii pojawi się wybór „do albumu / do odbitek” i przycisk „Odbitki”. Serduszka działają jak dotąd.</p>
        {blocked ? (
          <p className="warn-inline">{blocked}</p>
        ) : (
          <>
            <label className="check">
              <input type="checkbox" checked={on} disabled={busy} onChange={(e) => save({ client: e.target.checked })} />
              <span>{on ? "Włączone – klient może zamawiać odbitki w tej galerii" : "Pozwól klientowi zamawiać odbitki w tej galerii"}</span>
            </label>

            <div className="pp-modes" role="radiogroup" aria-label="Kto drukuje odbitki">
              <label className={mode === "lenslie" ? "on" : ""}>
                <input type="radio" name="pp-mode" checked={mode === "lenslie"} disabled={busy} onChange={() => save({ mode: "lenslie" })} />
                <span>
                  <strong>Drukuje i wysyła Lenslie</strong>
                  <small>Klient płaci Lenslie 1 zł za odbitkę (min. 20 szt., wysyłka InPost 15 zł). Ty nic nie robisz, a 10% wartości odbitek trafia na Twoje saldo.</small>
                </span>
              </label>
              <label className={mode === "own" ? "on" : ""}>
                <input type="radio" name="pp-mode" checked={mode === "own"} disabled={busy} onChange={() => save({ mode: "own", own })} />
                <span>
                  <strong>Sprzedaję sam</strong>
                  <small>
                    Twoje ceny i sposoby dostawy, klient płaci Tobie, a Ty drukujesz i wysyłasz. Lenslie pobiera {Math.round(OWN_FEE * 100)}% wartości odbitek z Twojego
                    salda – gdy saldo nie wystarczy, opłacisz prowizję po zamówieniu i dopiero wtedy zobaczysz wybrane zdjęcia.
                  </small>
                </span>
              </label>
            </div>
            {lenslieBlocked && <p className="warn-inline">{lenslieBlocked}</p>}

            {mode === "own" && (
              <div className="pp-own">
                <div className="invoice-grid">
                  <label>
                    Cena za odbitkę 10×15 (zł)
                    <input type="number" min={0.1} step={0.1} value={own.price} onChange={(e) => setOwn({ ...own, price: Number(e.target.value) })} />
                  </label>
                  <label>
                    Minimalne zamówienie (szt.)
                    <input type="number" min={1} step={1} value={own.min} onChange={(e) => setOwn({ ...own, min: Number(e.target.value) })} />
                  </label>
                </div>
                <p className="field-title">Sposoby dostawy</p>
                {own.methods.map((m, i) => (
                  <div key={m.id} className="pp-method-row">
                    <input value={m.name} onChange={(e) => setM(i, { name: e.target.value })} placeholder="np. Paczkomat InPost" aria-label="Nazwa" />
                    <input type="number" min={0} step={1} value={m.price} onChange={(e) => setM(i, { price: Number(e.target.value) })} aria-label="Cena (zł)" />
                    <label className="check">
                      <input type="checkbox" checked={m.address} onChange={(e) => setM(i, { address: e.target.checked })} />
                      <span>pytaj o adres</span>
                    </label>
                    <button type="button" className="as-link" onClick={() => setOwn({ ...own, methods: own.methods.filter((_, j) => j !== i) })}>
                      Usuń
                    </button>
                  </div>
                ))}
                {own.methods.length < 6 && (
                  <button type="button" className="as-link" onClick={() => setOwn({ ...own, methods: [...own.methods, { id: `m${Date.now().toString(36)}`, name: "", price: 0, address: true }] })}>
                    + Dodaj sposób dostawy
                  </button>
                )}
                <label className="pp-address">
                  Jak klient ma Ci zapłacić (pokażemy po zamówieniu i w mailu)
                  <textarea rows={3} value={own.payInfo} onChange={(e) => setOwn({ ...own, payInfo: e.target.value })} placeholder="np. BLIK na numer 600 000 000 albo przelew na konto … w tytule: odbitki + nazwisko" />
                </label>
                <button type="button" className="btn btn-dark" disabled={busy} onClick={() => save({ mode: "own", own }, "Zapisano ustawienia sprzedaży odbitek.")}>
                  Zapisz ceny i dostawy
                </button>
              </div>
            )}
          </>
        )}
        {msg && <p className="success">{msg}</p>}
        {err && (
          <p className="error" role="alert">
            {err}
          </p>
        )}
      </section>

      {(mode === "own" || orders.length > 0) && (
        <section className="settings-card">
          <p className="fs-kicker">Sprzedaję sam</p>
          <h2>Zamówienia odbitek od klientów</h2>
          {orders.length === 0 ? (
            <p className="hint-inline">Brak zamówień. Gdy klient zamówi odbitki, dostaniesz maila, a zamówienie pojawi się tutaj.</p>
          ) : (
            <ul className="pp-orders">
              {orders.map((o) => (
                <OwnOrder key={o.id} id={id} o={o} photos={photos} balance={balance} onChange={(n) => setOrders((list) => list.map((x) => (x.id === n.id ? n : x)))} />
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="settings-card">
        <p className="fs-kicker">Druk przez Lenslie</p>
        <h2>Zamów odbitki 10×15 dla siebie lub klienta</h2>
        <PhotoPrintsOrder
          mode="owner"
          galleryId={id}
          photos={photos}
          presets={selections.map((s) => ({ label: `Wybór: ${s.name || "klient"}`, names: s.photos }))}
          balance={balance}
          billing={billing}
        />
      </section>
    </>
  );
}

function OwnOrder({
  id,
  o,
  photos,
  balance,
  onChange,
}: {
  id: string;
  o: OwnOrderView;
  photos: { name: string; url: string; fileName: string }[];
  balance: number;
  onChange: (o: OwnOrderView) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState("");
  const date = new Date(o.createdAt).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const byName = new Map(photos.map((p) => [p.name, p]));

  async function post(body: Record<string, unknown>) {
    const res = await fetch("/api/photo-prints", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gallery: id, order: o.id, ...body }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Błąd");
    return data;
  }
  async function payFee(pay: "wallet" | "p24") {
    setBusy(true);
    setState("");
    try {
      const data = await post({ action: "pay-fee", pay });
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      window.location.reload();
    } catch (e) {
      setState(e instanceof Error ? e.message : "Błąd");
      setBusy(false);
    }
  }
  async function done() {
    setBusy(true);
    try {
      const data = await post({ action: "done" });
      onChange({ ...o, status: data.status });
    } catch (e) {
      setState(e instanceof Error ? e.message : "Błąd");
    } finally {
      setBusy(false);
    }
  }
  async function zip() {
    setState("Pobieram…");
    try {
      const res = await fetch(`/api/photo-prints?gallery=${encodeURIComponent(id)}&order=${encodeURIComponent(o.id)}`);
      const data = (await res.json()) as { files?: { name: string; url: string }[]; error?: string };
      if (!res.ok || !data.files) throw new Error(data.error ?? "Błąd");
      const list = data.files;
      const { downloadZip } = await import("client-zip");
      async function* files() {
        for (let i = 0; i < list.length; i++) {
          setState(`Pobieram ${i + 1}/${list.length}…`);
          yield { name: list[i].name, input: await fetch(list[i].url) };
        }
      }
      const blob = await downloadZip(files()).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `odbitki-${o.id}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      setState("");
    } catch (e) {
      setState(e instanceof Error ? e.message : "Błąd");
    }
  }

  return (
    <li className={o.status === "done" ? "pp-order done" : "pp-order"}>
      <div className="pp-order-head">
        <strong>
          {o.count} odbitek · {zl(o.price)}
        </strong>
        <span>{date}</span>
        <span className="pp-status">{!o.feePaid ? "czeka na prowizję" : o.status === "done" ? "zrealizowane" : "nowe"}</span>
      </div>
      {!o.feePaid ? (
        <div className="pp-fee">
          <p className="hint-inline">
            Opłać prowizję Lenslie {zl(o.fee)} (10% wartości odbitek), żeby zobaczyć wybrane zdjęcia i dane klienta.
          </p>
          <PayButtons price={o.fee} balance={balance} busy={busy} label="i pokaż zamówienie" onPay={payFee} />
        </div>
      ) : (
        <>
          <p className="hint-inline">
            {o.client?.name}, {o.client?.phone}, {o.client?.email} · {o.method}
            {o.address ? ` – ${o.address}` : ""} · papier {o.paper ? PAPER_LABEL[o.paper] : "—"}
          </p>
          <ul className="pp-grid pp-grid-small">
            {(o.items ?? []).map((i) => (
              <li key={i.name} className="on">
                <span className="pp-thumb">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {byName.get(i.name) && <img src={byName.get(i.name)!.url} alt="" loading="lazy" />}
                  <span className="pp-badge">{i.qty}×</span>
                </span>
                <small className="pp-fname">{byName.get(i.name)?.fileName ?? i.name}</small>
              </li>
            ))}
          </ul>
          <div className="pp-order-actions">
            <button type="button" className="btn" onClick={zip} disabled={busy}>
              Pobierz pliki (ZIP)
            </button>
            <button type="button" className="as-link" onClick={done} disabled={busy}>
              {o.status === "done" ? "Przywróć jako nowe" : "Oznacz jako zrealizowane"}
            </button>
          </div>
        </>
      )}
      {state && <p className="hint-inline">{state}</p>}
    </li>
  );
}
