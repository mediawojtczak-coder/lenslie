"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Prod = { id: string; name: string; amount: number; description: string; months: number; theme: "gold" | "blush" | "ink"; active: boolean };
type V = { id: string; name: string; amount: number; code: string; token: string; buyer: { name: string; email: string; phone?: string }; recipient: string; status: "awaiting" | "paid" | "used" | "cancelled"; createdAt: string; validUntil?: string; usedAt?: string };

const zl = (n: number) => `${n.toLocaleString("pl-PL", { maximumFractionDigits: 2 })} zł`;
const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" });

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio/bony", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null) ?? { error: "Brak połączenia." };
}

function ProductForm({ p, onDone }: { p?: Prod; onDone: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({ name: p?.name ?? "", amount: p ? String(p.amount).replace(".", ",") : "", description: p?.description ?? "", months: String(p?.months ?? 12), theme: p?.theme ?? "gold", active: p?.active ?? true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="st-form vb-pform">
      <div className="st-two">
        <div>
          <label>Nazwa bonu</label>
          <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="np. Sesja świąteczna" maxLength={80} />
        </div>
        <div>
          <label>Kwota (zł)</label>
          <input value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} inputMode="decimal" placeholder="500" />
        </div>
      </div>
      <label>Opis (co obejmuje)</label>
      <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} placeholder="np. 1 godzina sesji w plenerze, 20 obrobionych zdjęć w galerii online" />
      <div className="st-two">
        <div>
          <label>Ważność</label>
          <select value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })}>
            {[3, 6, 12, 18, 24].map((m) => (
              <option key={m} value={m}>
                {m} miesięcy
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>Wygląd</label>
          <div className="vb-themes">
            {(["gold", "blush", "ink"] as const).map((t) => (
              <button type="button" key={t} className={`vb-sw vb-${t}${f.theme === t ? " on" : ""}`} onClick={() => setF({ ...f, theme: t })} aria-label={t === "gold" ? "Złoty" : t === "blush" ? "Pudrowy" : "Czarny"} />
            ))}
          </div>
        </div>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} style={{ width: "auto", margin: 0 }} /> Widoczny na stronie z bonami
      </label>
      <div className="st-actions">
        <button
          type="button"
          className="st-btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr("");
            const d = await post({ action: "product-save", product: { ...f, id: p?.id } });
            setBusy(false);
            if (!d.ok) return setErr(d.error ?? "Nie udało się zapisać.");
            onDone();
            router.refresh();
          }}
        >
          {busy ? "Chwila…" : p ? "Zapisz" : "Dodaj bon"}
        </button>
        <button type="button" className="st-text" onClick={onDone}>
          Anuluj
        </button>
        {p && (
          <button
            type="button"
            className="st-del"
            onClick={async () => {
              if (!confirm(`Usunąć bon „${p.name}” z oferty? Sprzedane bony zostają ważne.`)) return;
              await post({ action: "product-delete", productId: p.id });
              onDone();
              router.refresh();
            }}
          >
            Usuń z oferty
          </button>
        )}
      </div>
      {err && <p className="st-err">{err}</p>}
    </div>
  );
}

// Bony podarunkowe w Studio: oferta, link do strony sprzedaży, zamówienia i ich potwierdzanie
export default function VouchersBoard({ shopUrl, products, vouchers, payoutOk }: { shopUrl: string; products: Prod[]; vouchers: V[]; payoutOk: boolean }) {
  const router = useRouter();
  const [edit, setEdit] = useState<string | null>(products.length ? null : "new");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const act = async (id: string, body: Record<string, unknown>, ok: string) => {
    setBusy(id);
    setMsg("");
    const d = await post({ voucherId: id, ...body });
    setBusy("");
    setMsg(d.ok ? ok : (d.error ?? "Nie udało się."));
    if (d.ok) router.refresh();
  };
  const awaiting = vouchers.filter((v) => v.status === "awaiting");
  const sold = vouchers.filter((v) => v.status === "paid");
  const rest = vouchers.filter((v) => v.status === "used" || v.status === "cancelled");
  const soldSum = vouchers.filter((v) => v.status === "paid" || v.status === "used").reduce((s, v) => s + v.amount, 0);

  return (
    <>
      <div className="st-tiles">
        <div className="st-tile">
          <b>{awaiting.length}</b>
          <span>czeka na wpłatę</span>
        </div>
        <div className="st-tile">
          <b>{sold.length}</b>
          <span>aktywnych bonów</span>
        </div>
        <div className="st-tile">
          <b>{zl(soldSum)}</b>
          <span>sprzedanych bonów</span>
        </div>
        <div className="st-tile">
          <b>{vouchers.filter((v) => v.status === "used").length}</b>
          <span>wykorzystanych</span>
        </div>
      </div>

      {!payoutOk && (
        <p className="st-err">
          Najpierw dodaj swoje dane do wpłat (konto lub BLIK) w <a href="/panel/konto?tab=wplaty">ustawieniach konta (Wpłaty)</a> – kupujący wpłacają prosto do Ciebie.
        </p>
      )}

      <div className="st-card">
        <h2>Strona z bonami</h2>
        <p className="hint-inline" style={{ marginTop: 0 }}>
          Wstaw ten link na Instagram, Facebook albo swoją stronę. Kupujący wybiera bon, wpłaca prosto do Ciebie, a po Twoim potwierdzeniu dostaje mailem piękny bon do wydruku.
        </p>
        <div className="vb-link">
          <input readOnly value={shopUrl} onFocus={(e) => e.target.select()} aria-label="Link do strony z bonami" />
          <button
            type="button"
            className="st-btn"
            onClick={async () => {
              await navigator.clipboard?.writeText(shopUrl).catch(() => undefined);
              setMsg("Link skopiowany.");
            }}
          >
            Kopiuj
          </button>
          <a className="st-btn ghost" href={shopUrl} target="_blank" rel="noreferrer">
            Podgląd
          </a>
        </div>
      </div>

      <div className="st-card" style={{ marginTop: 14 }}>
        <h2>Twoje bony</h2>
        {products.map((p) =>
          edit === p.id ? (
            <ProductForm key={p.id} p={p} onDone={() => setEdit(null)} />
          ) : (
            <div className="st-tpl-row" key={p.id}>
              <span className="vb-prow">
                <i className={`vb-sw vb-${p.theme}`} />
                <span>
                  <b>{p.name}</b> · {zl(p.amount)}
                  <small>
                    ważny {p.months} mies.{p.active ? "" : " · ukryty"}
                  </small>
                </span>
              </span>
              <button type="button" className="st-text" onClick={() => setEdit(p.id)}>
                Edytuj
              </button>
            </div>
          ),
        )}
        {edit === "new" ? (
          <ProductForm onDone={() => setEdit(null)} />
        ) : (
          <button type="button" className="st-btn ghost" style={{ marginTop: 10 }} onClick={() => setEdit("new")}>
            + Dodaj bon
          </button>
        )}
      </div>

      {msg && <p className="st-msg">{msg}</p>}

      {[
        ["Czekają na wpłatę", awaiting],
        ["Sprzedane – do wykorzystania", sold],
        ["Wykorzystane i anulowane", rest],
      ].map(([title, list]) =>
        (list as V[]).length ? (
          <div className="st-list" style={{ marginTop: 16 }} key={title as string}>
            <div className="st-row vb-row head">
              <span>{title as string}</span>
              <span>Kod</span>
              <span>Kwota</span>
              <span />
            </div>
            {(list as V[]).map((v) => (
              <div className={v.status === "used" || v.status === "cancelled" ? "st-row vb-row past" : "st-row vb-row"} key={v.id}>
                <span>
                  {v.name}
                  <small>
                    {v.buyer.name} · {v.buyer.email}
                    {v.recipient ? ` · dla: ${v.recipient}` : ""} · {day(v.createdAt)}
                    {v.validUntil && v.status === "paid" ? ` · ważny do ${day(v.validUntil)}` : ""}
                    {v.status === "used" && v.usedAt ? ` · wykorzystany ${day(v.usedAt)}` : ""}
                    {v.status === "cancelled" ? " · anulowany" : ""}
                  </small>
                </span>
                <span className="um-mono">{v.code}</span>
                <span>{zl(v.amount)}</span>
                <span className="vb-acts">
                  {v.status === "awaiting" && (
                    <>
                      <button type="button" className="st-btn st-btn-sm" disabled={busy === v.id} onClick={() => act(v.id, { action: "status", status: "paid" }, "Wpłata potwierdzona – kupujący dostał bon mailem.")}>
                        Wpłynęło ✓
                      </button>
                      <button type="button" className="st-del" disabled={busy === v.id} onClick={() => confirm("Anulować to zamówienie?") && act(v.id, { action: "status", status: "cancelled" }, "Zamówienie anulowane.")}>
                        Anuluj
                      </button>
                    </>
                  )}
                  {v.status === "paid" && (
                    <>
                      <button type="button" className="st-btn st-btn-sm" disabled={busy === v.id} onClick={() => act(v.id, { action: "status", status: "used" }, "Bon oznaczony jako wykorzystany.")}>
                        Wykorzystany
                      </button>
                      <a className="st-text" href={`/bon/${v.token}`} target="_blank" rel="noreferrer">
                        Bon
                      </a>
                      <button type="button" className="st-text" disabled={busy === v.id} onClick={() => act(v.id, { action: "resend" }, "Wysłano bon ponownie.")}>
                        Wyślij ponownie
                      </button>
                    </>
                  )}
                  {v.status === "used" && (
                    <button type="button" className="st-text" disabled={busy === v.id} onClick={() => act(v.id, { action: "status", status: "paid" }, "Cofnięto.")}>
                      Cofnij
                    </button>
                  )}
                  {v.status === "cancelled" && (
                    <button type="button" className="st-del" disabled={busy === v.id} onClick={() => act(v.id, { action: "delete" }, "Usunięto.")}>
                      Usuń
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>
        ) : null,
      )}
    </>
  );
}
