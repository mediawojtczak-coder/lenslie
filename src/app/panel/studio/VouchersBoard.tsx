"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStudioLang } from "@/components/StudioLangProvider";
import { money, type StudioCur } from "@/lib/studio-kinds";

type Prod = { id: string; name: string; amount: number; description: string; months: number; theme: "gold" | "blush" | "ink"; active: boolean };
type V = { id: string; name: string; amount: number; code: string; token: string; buyer: { name: string; email: string; phone?: string }; recipient: string; status: "awaiting" | "paid" | "used" | "cancelled"; createdAt: string; validUntil?: string; usedAt?: string };

const useT = (cur: StudioCur = "PLN") => {
  const en = useStudioLang() === "en";
  return {
    en,
    t: (pl: string, e: string) => (en ? e : pl),
    zl: (n: number) => money(n, cur),
    day: (iso: string) => new Date(iso).toLocaleDateString(en ? "en-GB" : "pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" }),
  };
};

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio/bony", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null) ?? { error: "Brak połączenia. / No connection." };
}

function ProductForm({ p, onDone, cur }: { p?: Prod; onDone: () => void; cur: StudioCur }) {
  const router = useRouter();
  const { en, t } = useT(cur);
  const sign = cur === "PLN" ? "zł" : cur === "EUR" ? "€" : cur === "GBP" ? "£" : "$";
  const [f, setF] = useState({ name: p?.name ?? "", amount: p ? String(p.amount).replace(".", ",") : "", description: p?.description ?? "", months: String(p?.months ?? 12), theme: p?.theme ?? "gold", active: p?.active ?? true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <div className="st-form vb-pform">
      <div className="st-two">
        <div>
          <label>{t("Nazwa bonu", "Voucher name")}</label>
          <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t("np. Sesja świąteczna", "e.g. Christmas mini session")} maxLength={80} />
        </div>
        <div>
          <label>
            {t("Kwota", "Amount")} ({sign})
          </label>
          <input value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} inputMode="decimal" placeholder="500" />
        </div>
      </div>
      <label>{t("Opis (co obejmuje)", "Description (what's included)")}</label>
      <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} placeholder={t("np. 1 godzina sesji w plenerze, 20 obrobionych zdjęć w galerii online", "e.g. a 1-hour outdoor session, 20 edited photos in an online gallery")} />
      <div className="st-two">
        <div>
          <label>{t("Ważność", "Valid for")}</label>
          <select value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })}>
            {[3, 6, 12, 18, 24].map((m) => (
              <option key={m} value={m}>
                {m} {t("miesięcy", "months")}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{t("Wygląd", "Look")}</label>
          <div className="vb-themes">
            {(["gold", "blush", "ink"] as const).map((th) => (
              <button type="button" key={th} className={`vb-sw vb-${th}${f.theme === th ? " on" : ""}`} onClick={() => setF({ ...f, theme: th })} aria-label={th === "gold" ? (en ? "Gold" : "Złoty") : th === "blush" ? (en ? "Blush" : "Pudrowy") : en ? "Black" : "Czarny"} />
            ))}
          </div>
        </div>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} style={{ width: "auto", margin: 0 }} /> {t("Widoczny na stronie z bonami", "Visible on your voucher page")}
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
            if (!d.ok) return setErr(d.error ?? t("Nie udało się zapisać.", "Couldn't save."));
            onDone();
            router.refresh();
          }}
        >
          {busy ? t("Chwila…", "One moment…") : p ? t("Zapisz", "Save") : t("Dodaj bon", "Add voucher")}
        </button>
        <button type="button" className="st-text" onClick={onDone}>
          {t("Anuluj", "Cancel")}
        </button>
        {p && (
          <button
            type="button"
            className="st-del"
            onClick={async () => {
              if (!confirm(en ? `Remove “${p.name}” from your offer? Vouchers already sold stay valid.` : `Usunąć bon „${p.name}” z oferty? Sprzedane bony zostają ważne.`)) return;
              await post({ action: "product-delete", productId: p.id });
              onDone();
              router.refresh();
            }}
          >
            {t("Usuń z oferty", "Remove from offer")}
          </button>
        )}
      </div>
      {err && <p className="st-err">{err}</p>}
    </div>
  );
}

// Bony podarunkowe w Studio: oferta, link do strony sprzedaży, zamówienia i ich potwierdzanie
export default function VouchersBoard({ shopUrl, products, vouchers, payoutOk, cur = "PLN" }: { shopUrl: string; products: Prod[]; vouchers: V[]; payoutOk: boolean; cur?: StudioCur }) {
  const router = useRouter();
  const { en, t, zl, day } = useT(cur);
  const [edit, setEdit] = useState<string | null>(products.length ? null : "new");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const act = async (id: string, body: Record<string, unknown>, ok: string) => {
    setBusy(id);
    setMsg("");
    const d = await post({ voucherId: id, ...body });
    setBusy("");
    setMsg(d.ok ? ok : (d.error ?? t("Nie udało się.", "Something went wrong.")));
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
          <span>{t("czeka na wpłatę", "awaiting payment")}</span>
        </div>
        <div className="st-tile">
          <b>{sold.length}</b>
          <span>{t("aktywnych bonów", "active vouchers")}</span>
        </div>
        <div className="st-tile">
          <b>{zl(soldSum)}</b>
          <span>{t("sprzedanych bonów", "vouchers sold")}</span>
        </div>
        <div className="st-tile">
          <b>{vouchers.filter((v) => v.status === "used").length}</b>
          <span>{t("wykorzystanych", "redeemed")}</span>
        </div>
      </div>

      {!payoutOk && (
        <p className="st-err">
          {en ? (
            <>
              First add your payment details (bank account / IBAN or PayPal) in <a href="/panel/konto?tab=wplaty">account settings (Payments)</a> – buyers pay you directly.
            </>
          ) : (
            <>
              Najpierw dodaj swoje dane do wpłat (konto lub BLIK) w <a href="/panel/konto?tab=wplaty">ustawieniach konta (Wpłaty)</a> – kupujący wpłacają prosto do Ciebie.
            </>
          )}
        </p>
      )}

      <div className="st-card">
        <h2>{t("Strona z bonami", "Voucher page")}</h2>
        <p className="hint-inline" style={{ marginTop: 0 }}>
          {t(
            "Wstaw ten link na Instagram, Facebook albo swoją stronę. Kupujący wybiera bon, wpłaca prosto do Ciebie, a po Twoim potwierdzeniu dostaje mailem piękny bon do wydruku.",
            "Share this link on Instagram, Facebook or your website. The buyer chooses a voucher and pays you directly; once you confirm, they get a beautiful printable voucher by e-mail.",
          )}
        </p>
        <div className="vb-link">
          <input readOnly value={shopUrl} onFocus={(e) => e.target.select()} aria-label={t("Link do strony z bonami", "Voucher page link")} />
          <button
            type="button"
            className="st-btn"
            onClick={async () => {
              await navigator.clipboard?.writeText(shopUrl).catch(() => undefined);
              setMsg(t("Link skopiowany.", "Link copied."));
            }}
          >
            {t("Kopiuj", "Copy")}
          </button>
          <a className="st-btn ghost" href={shopUrl} target="_blank" rel="noreferrer">
            {t("Podgląd", "Preview")}
          </a>
        </div>
      </div>

      <div className="st-card" style={{ marginTop: 14 }}>
        <h2>{t("Twoje bony", "Your vouchers")}</h2>
        {products.map((p) =>
          edit === p.id ? (
            <ProductForm key={p.id} p={p} onDone={() => setEdit(null)} cur={cur} />
          ) : (
            <div className="st-tpl-row" key={p.id}>
              <span className="vb-prow">
                <i className={`vb-sw vb-${p.theme}`} />
                <span>
                  <b>{p.name}</b> · {zl(p.amount)}
                  <small>
                    {en ? `valid ${p.months} months` : `ważny ${p.months} mies.`}
                    {p.active ? "" : t(" · ukryty", " · hidden")}
                  </small>
                </span>
              </span>
              <button type="button" className="st-text" onClick={() => setEdit(p.id)}>
                {t("Edytuj", "Edit")}
              </button>
            </div>
          ),
        )}
        {edit === "new" ? (
          <ProductForm onDone={() => setEdit(null)} cur={cur} />
        ) : (
          <button type="button" className="st-btn ghost" style={{ marginTop: 10 }} onClick={() => setEdit("new")}>
            {t("+ Dodaj bon", "+ Add voucher")}
          </button>
        )}
      </div>

      {msg && <p className="st-msg">{msg}</p>}

      {[
        [t("Czekają na wpłatę", "Awaiting payment"), awaiting],
        [t("Sprzedane – do wykorzystania", "Sold – to be redeemed"), sold],
        [t("Wykorzystane i anulowane", "Redeemed and cancelled"), rest],
      ].map(([title, list]) =>
        (list as V[]).length ? (
          <div className="st-list" style={{ marginTop: 16 }} key={title as string}>
            <div className="st-row vb-row head">
              <span>{title as string}</span>
              <span>{t("Kod", "Code")}</span>
              <span>{t("Kwota", "Amount")}</span>
              <span />
            </div>
            {(list as V[]).map((v) => (
              <div className={v.status === "used" || v.status === "cancelled" ? "st-row vb-row past" : "st-row vb-row"} key={v.id}>
                <span>
                  {v.name}
                  <small>
                    {v.buyer.name} · {v.buyer.email}
                    {v.recipient ? ` · ${t("dla", "for")}: ${v.recipient}` : ""} · {day(v.createdAt)}
                    {v.validUntil && v.status === "paid" ? ` · ${t("ważny do", "valid until")} ${day(v.validUntil)}` : ""}
                    {v.status === "used" && v.usedAt ? ` · ${t("wykorzystany", "redeemed")} ${day(v.usedAt)}` : ""}
                    {v.status === "cancelled" ? t(" · anulowany", " · cancelled") : ""}
                  </small>
                </span>
                <span className="um-mono">{v.code}</span>
                <span>{zl(v.amount)}</span>
                <span className="vb-acts">
                  {v.status === "awaiting" && (
                    <>
                      <button type="button" className="st-btn st-btn-sm" disabled={busy === v.id} onClick={() => act(v.id, { action: "status", status: "paid" }, t("Wpłata potwierdzona – kupujący dostał bon mailem.", "Payment confirmed – the buyer got the voucher by e-mail."))}>
                        {t("Wpłynęło ✓", "Paid ✓")}
                      </button>
                      <button type="button" className="st-del" disabled={busy === v.id} onClick={() => confirm(t("Anulować to zamówienie?", "Cancel this order?")) && act(v.id, { action: "status", status: "cancelled" }, t("Zamówienie anulowane.", "Order cancelled."))}>
                        {t("Anuluj", "Cancel")}
                      </button>
                    </>
                  )}
                  {v.status === "paid" && (
                    <>
                      <button type="button" className="st-btn st-btn-sm" disabled={busy === v.id} onClick={() => act(v.id, { action: "status", status: "used" }, t("Bon oznaczony jako wykorzystany.", "Voucher marked as redeemed."))}>
                        {t("Wykorzystany", "Redeemed")}
                      </button>
                      <a className="st-text" href={`/bon/${v.token}`} target="_blank" rel="noreferrer">
                        {t("Bon", "Voucher")}
                      </a>
                      <button type="button" className="st-text" disabled={busy === v.id} onClick={() => act(v.id, { action: "resend" }, t("Wysłano bon ponownie.", "Voucher sent again."))}>
                        {t("Wyślij ponownie", "Send again")}
                      </button>
                    </>
                  )}
                  {v.status === "used" && (
                    <button type="button" className="st-text" disabled={busy === v.id} onClick={() => act(v.id, { action: "status", status: "paid" }, t("Cofnięto.", "Undone."))}>
                      {t("Cofnij", "Undo")}
                    </button>
                  )}
                  {v.status === "cancelled" && (
                    <button type="button" className="st-del" disabled={busy === v.id} onClick={() => act(v.id, { action: "delete" }, t("Usunięto.", "Deleted."))}>
                      {t("Usuń", "Delete")}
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
