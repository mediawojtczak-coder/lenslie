"use client";

import { useMemo, useState } from "react";
import PayButtons from "@/components/PayButtons";
import InvoiceFields from "@/components/InvoiceFields";
import type { Billing } from "@/lib/billing";
import {
  photoPrintPrice,
  zl,
  PHOTO_PRINT_MIN,
  PHOTO_PRINT_DISCOUNT_FROM,
  PHOTO_PRINT_MAX_COPIES,
  PHOTO_PRINT_SHIPPING,
  PHOTO_PRINT_UNIT,
  ownPrice,
  type OwnPrints,
  type PhotoPaper,
} from "@/lib/photo-prints-prices";

type Photo = { name: string; url: string; fileName?: string };
type Preset = { label: string; names: string[] };

// Zamawianie odbitek 10×15 (tylko po polsku): wybór zdjęć i liczby sztuk, papier, paczkomat, płatność.
// mode="owner" – fotograf w panelu (saldo albo Przelewy24, faktura); mode="client" – klient w galerii (Przelewy24).
export default function PhotoPrintsOrder({
  mode,
  galleryId,
  photos,
  presets = [],
  initial,
  initialQty,
  onChange,
  balance = 0,
  billing,
  onCancel,
  own,
}: {
  own?: OwnPrints; // sprzedaje fotograf: jego cena, minimum i sposoby dostawy, płatność bezpośrednio u niego
  mode: "owner" | "client";
  galleryId: string;
  photos: Photo[];
  presets?: Preset[];
  initial?: string[];
  initialQty?: Record<string, number>; // np. koszyk odbitek zebrany w powiększeniu zdjęć
  onChange?: (qty: Record<string, number>) => void;
  balance?: number;
  billing?: Billing;
  onCancel?: () => void;
}) {
  const [qty, setQtyRaw] = useState<Record<string, number>>(() =>
    initialQty && Object.keys(initialQty).length ? initialQty : Object.fromEntries((initial ?? []).map((n) => [n, 1])),
  );
  const setQty = (v: Record<string, number> | ((q: Record<string, number>) => Record<string, number>)) =>
    setQtyRaw((q) => {
      const next = typeof v === "function" ? v(q) : v;
      onChange?.(next);
      return next;
    });
  const [paper, setPaper] = useState<PhotoPaper>("blysk");
  const [ship, setShip] = useState({ name: "", phone: "", email: "", locker: "" });
  const [invoice, setInvoice] = useState<Billing>(billing ?? { want: false, company: "", nip: "", street: "", postcode: "", city: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [all, setAll] = useState(false);

  const [methodId, setMethodId] = useState(own?.methods[0]?.id ?? "");
  const [address, setAddress] = useState("");
  const [ownDone, setOwnDone] = useState<{ total: number; payInfo: string } | null>(null);
  const method = own?.methods.find((m) => m.id === methodId);
  const MIN = own ? own.min : PHOTO_PRINT_MIN;
  const count = useMemo(() => Object.values(qty).reduce((s, n) => s + n, 0), [qty]);
  const chosen = Object.values(qty).filter((n) => n > 0).length;
  const lp = photoPrintPrice(count);
  const op = own ? ownPrice(own, count, method) : null;
  const price = op ? { subtotal: op.prints, discount: 0, total: op.total, shipping: op.shipping } : lp;
  const missing = Math.max(0, MIN - count);
  const toDiscount = own ? 0 : PHOTO_PRINT_DISCOUNT_FROM - count;

  const bump = (name: string, d: number) =>
    setQty((q) => {
      const n = Math.max(0, Math.min(PHOTO_PRINT_MAX_COPIES, (q[name] ?? 0) + d));
      const next = { ...q };
      if (n) next[name] = n;
      else delete next[name];
      return next;
    });
  const fill = (names: string[], copies = 1) => setQty(Object.fromEntries(names.filter((n) => photos.some((p) => p.name === n)).map((n) => [n, copies])));
  const set = (k: keyof typeof ship) => (e: React.ChangeEvent<HTMLInputElement>) => setShip({ ...ship, [k]: e.target.value });

  async function pay(how: "wallet" | "p24") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/photo-prints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode === "owner" ? "order" : "client-order",
          gallery: galleryId,
          items: Object.entries(qty).map(([name, q]) => ({ name, qty: q })),
          paper,
          shipping: ship,
          method: methodId,
          address,
          pay: how,
          invoice: mode === "owner" ? invoice : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Nie udało się złożyć zamówienia.");
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      if (data.own) {
        try {
          sessionStorage.removeItem(`lenslie-odbitki-${galleryId}`);
        } catch {
          /* brak */
        }
        setOwnDone({ total: data.total, payInfo: data.payInfo ?? "" });
        onChange?.({});
      }
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się złożyć zamówienia.");
    } finally {
      setBusy(false);
    }
  }

  if (done && ownDone) {
    return (
      <div className="success-box">
        <p>Dziękujemy! Zamówienie odbitek trafiło do fotografa – potwierdzenie wysłaliśmy mailem.</p>
        <p>
          Do zapłaty fotografowi: <strong>{zl(ownDone.total)}</strong>.
        </p>
        {ownDone.payInfo ? <p>Jak zapłacić: {ownDone.payInfo}</p> : <p>Fotograf odezwie się w sprawie płatności i odbioru.</p>}
      </div>
    );
  }
  if (done) {
    return (
      <p className="success-box">
        Dziękujemy! Zamówienie odbitek przyjęte – potwierdzenie wysłaliśmy mailem. Odbitki wyślemy InPostem do wybranego paczkomatu.
      </p>
    );
  }

  const shown = all ? photos : photos.slice(0, 60);

  return (
    <div className="pp">
      {own ? (
        <p className="pp-price">
          <strong>{zl(own.price)}</strong> za odbitkę 10×15 · min. {own.min} szt.
        </p>
      ) : (
        <p className="pp-price">
          <strong>{zl(PHOTO_PRINT_UNIT)}</strong> za odbitkę 10×15 · min. {PHOTO_PRINT_MIN} szt. · powyżej 500 szt. <strong>−10%</strong> · wysyłka InPost {zl(PHOTO_PRINT_SHIPPING)}
        </p>
      )}

      <div className="pp-quick">
        <button type="button" className="chip" onClick={() => fill(photos.map((p) => p.name))}>
          Wszystkie zdjęcia ({photos.length})
        </button>
        {presets
          .filter((p) => p.names.length > 0)
          .map((p) => (
            <button key={p.label} type="button" className="chip" onClick={() => fill(p.names)}>
              {p.label} ({p.names.length})
            </button>
          ))}
        {count > 0 && (
          <button type="button" className="chip" onClick={() => setQty({})}>
            Wyczyść
          </button>
        )}
      </div>
      <p className="hint-inline">Stuknij zdjęcie, żeby je dodać. Przyciskami − i + zmienisz liczbę odbitek danego zdjęcia.</p>

      <ul className="pp-grid">
        {shown.map((p) => {
          const n = qty[p.name] ?? 0;
          return (
            <li key={p.name} className={n ? "on" : ""}>
              <button type="button" className="pp-thumb" onClick={() => bump(p.name, n ? 0 : 1)} aria-label={`${p.fileName ?? p.name}: ${n} szt.`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" loading="lazy" decoding="async" />
                {n > 0 && <span className="pp-badge">{n}×</span>}
              </button>
              {n > 0 && (
                <div className="pp-step">
                  <button type="button" onClick={() => bump(p.name, -1)} aria-label="Mniej">
                    −
                  </button>
                  <span>{n}</span>
                  <button type="button" onClick={() => bump(p.name, 1)} aria-label="Więcej">
                    +
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {!all && photos.length > shown.length && (
        <button type="button" className="as-link" onClick={() => setAll(true)}>
          Pokaż wszystkie zdjęcia ({photos.length})
        </button>
      )}

      <div className="pp-paper" role="radiogroup" aria-label="Papier">
        <span className="field-title">Papier</span>
        {(["blysk", "mat"] as const).map((k) => (
          <label key={k} className={paper === k ? "on" : ""}>
            <input type="radio" name={`pp-paper-${mode}`} checked={paper === k} onChange={() => setPaper(k)} />
            {k === "blysk" ? "Błyszczący" : "Matowy"}
          </label>
        ))}
      </div>

      {own ? (
        <>
          <p className="field-title">Dostawa</p>
          <div className="pp-paper pp-methods" role="radiogroup" aria-label="Dostawa">
            {own.methods.map((m) => (
              <label key={m.id} className={methodId === m.id ? "on" : ""}>
                <input type="radio" name="pp-method" checked={methodId === m.id} onChange={() => setMethodId(m.id)} />
                {m.name} {m.price > 0 ? `· ${zl(m.price)}` : "· bez opłat"}
              </label>
            ))}
          </div>
          <div className="invoice-grid">
            <label>
              Imię i nazwisko
              <input value={ship.name} onChange={set("name")} autoComplete="name" />
            </label>
            <label>
              Telefon
              <input value={ship.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="600 000 000" />
            </label>
            <label>
              E-mail
              <input value={ship.email} onChange={set("email")} type="email" autoComplete="email" />
            </label>
          </div>
          {method?.address && (
            <label className="pp-address">
              Adres dostawy albo kod paczkomatu
              <textarea value={address} onChange={(e) => setAddress(e.target.value)} rows={2} autoComplete="street-address" />
            </label>
          )}
        </>
      ) : (
        <>
        <p className="field-title">Wysyłka InPost do paczkomatu</p>
        <div className="invoice-grid">
          <label>
            Imię i nazwisko odbiorcy
            <input value={ship.name} onChange={set("name")} autoComplete="name" />
          </label>
          <label>
            Telefon (kod odbioru)
            <input value={ship.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="600 000 000" />
          </label>
          <label>
            E-mail
            <input value={ship.email} onChange={set("email")} type="email" autoComplete="email" />
          </label>
          <label>
            Kod paczkomatu
            <input value={ship.locker} onChange={set("locker")} placeholder="np. KRA01M" />
          </label>
        </div>
        <p className="hint-inline">
          <a href="https://inpost.pl/znajdz-paczkomat" target="_blank" rel="noreferrer">
            Znajdź paczkomat na mapie InPost ›
          </a>
        </p>
        </>
      )}
      {mode === "owner" && <InvoiceFields value={invoice} onChange={setInvoice} />}

      <div className="prn-sum">
        <span>
          Odbitki 10×15 – {count} szt. ({chosen} zdj.)
        </span>
        <span>{zl(price.subtotal)}</span>
        {price.discount > 0 && (
          <>
            <span>Rabat 10% (powyżej 500 szt.)</span>
            <span>−{zl(price.discount)}</span>
          </>
        )}
        <span>{own ? method?.name ?? "Dostawa" : "Wysyłka InPost"}</span>
        <span>{zl(own ? price.shipping : PHOTO_PRINT_SHIPPING)}</span>
        <strong>Razem</strong>
        <strong>{zl(count ? price.total : 0)}</strong>
      </div>
      {missing > 0 ? (
        <p className="warn-inline">
          {count === 0 ? `Wybierz co najmniej ${MIN} odbitek.` : `Dodaj jeszcze ${missing} szt. – minimalne zamówienie to ${MIN} odbitek.`}
        </p>
      ) : (
        toDiscount > 0 &&
        toDiscount <= 100 && <p className="hint-inline">Jeszcze {toDiscount} szt., a cała paczka będzie 10% taniej.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {mode === "owner" ? (
        <PayButtons price={price.total} balance={balance} busy={busy} disabled={missing > 0} label="i zamów odbitki" onPay={pay} />
      ) : (
        <button type="button" className="btn btn-dark pp-pay" disabled={busy || missing > 0} onClick={() => pay("p24")}>
          {busy ? (own ? "Wysyłam zamówienie…" : "Przechodzę do płatności…") : own ? `Zamawiam – zapłacę fotografowi ${zl(price.total)}` : `Zamawiam i płacę ${zl(price.total)} – BLIK / przelew`}
        </button>
      )}
      {onCancel && (
        <button type="button" className="as-link" disabled={busy} onClick={onCancel}>
          Anuluj
        </button>
      )}
      <p className="prn-note">
        {own
          ? "Odbitki przygotuje Twój fotograf. Po złożeniu zamówienia zobaczysz, jak zapłacić, a potwierdzenie przyjdzie mailem."
          : "Odbitki wywołujemy z oryginałów zdjęć w pełnej jakości. Gdy paczka wyjdzie, dostaniesz e-mail z numerem przesyłki."}
      </p>
    </div>
  );
}
