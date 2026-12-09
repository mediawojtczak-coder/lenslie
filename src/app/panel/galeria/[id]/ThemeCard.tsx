"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { tr, money } from "@/lib/lang";
import PayButtons from "@/components/PayButtons";
import { useCur } from "@/components/CurrencyProvider";
import { addonPriceF, fmtCur } from "@/lib/foreign-prices";
import InvoiceFields from "@/components/InvoiceFields";
import type { Billing } from "@/lib/billing";
import type { Theme, ThemeId } from "@/lib/themes";

// Wybór motywu galerii klienta; motywy premium kupuje się raz na konto
export default function ThemeCard({
  id,
  themes,
  current,
  owned,
  balance,
  billing,
}: {
  id: string;
  themes: Theme[];
  current: ThemeId;
  owned: ThemeId[];
  balance: number;
  billing: Billing;
}) {
  const lang = useLang();
  const cur = useCur();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const router = useRouter();
  const [picked, setPicked] = useState<ThemeId>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invoice, setInvoice] = useState<Billing>(billing);
  const has = (th: Theme) => th.price === 0 || owned.includes(th.id);
  const sel = themes.find((th) => th.id === picked)!;

  async function call(body: Record<string, unknown>) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/galleries/${id}/theme`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Error");
      if (data.redirect) {
        window.location.href = data.redirect;
        return;
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="settings-card theme-card">
      <div className="theme-left">
      <h2>{t("Motyw galerii", "Gallery theme")}</h2>
      <p>{t("Wygląd galerii, którą widzi klient. Motywy premium są za darmo, gdy masz wykupioną choć jedną galerię w Lenslie.", "How the gallery looks to your client. Premium themes are free once you have at least one paid Lenslie gallery.")}</p>
      <div className="theme-grid">
        {themes.map((th) => (
          <button key={th.id} type="button" className={picked === th.id ? "theme-tile active" : "theme-tile"} onClick={() => setPicked(th.id)} aria-pressed={picked === th.id}>
            <span className={`theme-prev tp-${th.id}`} style={{ background: th.swatch[0], color: th.swatch[1] }}>
              <span className="tp-title">{lang === "en" ? "Emma & James" : "Anna & Marek"}</span>
              <span className="tp-row">
                <i style={{ background: th.swatch[2] }} />
                <i style={{ background: th.swatch[2] }} />
                <i style={{ background: th.swatch[2] }} />
              </span>
            </span>
            <strong>{lang === "en" ? th.nameEn : th.name}</strong>
            <small>{lang === "en" ? th.descEn : th.desc}</small>
            <em>
              {current === th.id ? t("W tej galerii", "In this gallery") : has(th) ? (th.price ? t("Twój", "Owned") : t("Darmowy", "Free")) : cur ? fmtCur(addonPriceF("theme", cur), cur) : money(th.price, lang)}
            </em>
          </button>
        ))}
      </div>
      <a className="as-link theme-open" href={`/galeria/${id}?motyw=${picked}`} target="_blank" rel="noreferrer">
        {t("Otwórz podgląd w nowej karcie ›", "Open the preview in a new tab ›")}
      </a>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {picked !== current &&
        (has(sel) ? (
          <button type="button" className="btn theme-apply" disabled={busy} onClick={() => call({ action: "set", theme: picked })}>
            {busy ? t("Zapisuję…", "Saving…") : t("Użyj w tej galerii", "Use in this gallery")}
          </button>
        ) : (
          <div className="theme-buy">
            <InvoiceFields value={invoice} onChange={setInvoice} />
            <PayButtons
              price={sel.price}
              foreign={cur && sel.price > 0 ? addonPriceF("theme", cur) : undefined}
              balance={balance}
              busy={busy}
              label={t("za motyw", "for the theme")}
              onPay={(pay) => call({ action: "buy", theme: picked, pay, invoice })}
            />
          </div>
        ))}
      </div>
      <ThemePreview id={id} theme={picked} name={lang === "en" ? sel.nameEn : sel.name} t={t} />
    </div>
  );
}

// Podgląd na żywo: ta galeria w wybranym motywie, pomniejszona jak zrzut ekranu (komputer albo telefon)
function ThemePreview({ id, theme, name, t }: { id: string; theme: ThemeId; name: string; t: (pl: string, en: string) => string }) {
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [loading, setLoading] = useState(true);
  const [w, setW] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const vw = device === "desktop" ? 1280 : 390;
  const vh = device === "desktop" ? 800 : 844;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, [device]);

  useEffect(() => setLoading(true), [theme, device]);

  const scale = w ? w / vw : 0;
  return (
    <aside className="theme-live">
      <div className="theme-live-head">
        <span>
          {t("Tak zobaczy to klient", "What your client will see")} · <b>{name}</b>
        </span>
        <div className="theme-dev" role="group">
          <button type="button" className={device === "desktop" ? "on" : ""} onClick={() => setDevice("desktop")}>
            {t("Komputer", "Desktop")}
          </button>
          <button type="button" className={device === "phone" ? "on" : ""} onClick={() => setDevice("phone")}>
            {t("Telefon", "Phone")}
          </button>
        </div>
      </div>
      <div className={`theme-frame th-${device}`}>
        {device === "desktop" && (
          <div className="theme-bar">
            <i />
            <i />
            <i />
          </div>
        )}
        <div ref={box} className="theme-screen" style={{ height: scale ? vh * scale : undefined }}>
          {scale > 0 && (
            <iframe
              key={`${theme}-${device}`}
              src={`/galeria/${id}?motyw=${theme}`}
              title={t("Podgląd galerii", "Gallery preview")}
              loading="lazy"
              onLoad={() => setLoading(false)}
              style={{ width: vw, height: vh, transform: `scale(${scale})` }}
            />
          )}
          {loading && <div className="theme-loading">{t("Ładuję podgląd…", "Loading preview…")}</div>}
        </div>
      </div>
      <p className="theme-live-hint">{t("Możesz przewijać podgląd, żeby zobaczyć zdjęcia.", "You can scroll the preview to see the photos.")}</p>
    </aside>
  );
}
