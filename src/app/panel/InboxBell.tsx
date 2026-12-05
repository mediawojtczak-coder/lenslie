"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";

type Item = { id: string; kind: string; title: string; text?: string; url?: string; at: string; read?: boolean; en?: { title: string; text?: string } };

const ICON: Record<string, string> = { selection: "♥", order: "🛒", payment: "💰", album: "📖", contract: "✍️", survey: "📝", voucher: "🎁", booking: "📅", prints: "🖼️", gallery: "🗂️", info: "✨" };

// Dzwoneczek z powiadomieniami obok salda
export default function InboxBell() {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const load = () =>
    fetch("/api/inbox", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setItems(d.items ?? []);
        setUnread(d.unread ?? 0);
      })
      .catch(() => undefined);

  useEffect(() => {
    load();
    const iv = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    const vis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("lenslie:inbox", load);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("lenslie:inbox", load);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const mark = (body: Record<string, unknown>) => fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const ago = (s: string) => {
    const m = Math.max(1, Math.round((Date.now() - Date.parse(s)) / 60000));
    if (m < 60) return t(`${m} min temu`, `${m} min ago`);
    const h = Math.round(m / 60);
    if (h < 24) return t(`${h} godz. temu`, `${h} h ago`);
    const d = Math.round(h / 24);
    if (d < 7) return t(d === 1 ? "wczoraj" : `${d} dni temu`, d === 1 ? "yesterday" : `${d} days ago`);
    return new Date(s).toLocaleDateString(lang === "en" ? "en-GB" : "pl-PL", { day: "numeric", month: "short" });
  };

  return (
    <div className="ib" ref={box}>
      <button
        type="button"
        className={unread ? "ib-btn has" : "ib-btn"}
        aria-label={t(`Powiadomienia${unread ? ` – nowe: ${unread}` : ""}`, `Notifications${unread ? ` – ${unread} new` : ""}`)}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open) load();
        }}
      >
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 && <span className="ib-badge">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="ib-panel" role="dialog" aria-label={t("Powiadomienia", "Notifications")}>
          <div className="ib-head">
            <b>{t("Powiadomienia", "Notifications")}</b>
            {unread > 0 && (
              <button
                type="button"
                className="ib-link"
                onClick={async () => {
                  setItems(items.map((i) => ({ ...i, read: true })));
                  setUnread(0);
                  await mark({ all: true });
                }}
              >
                {t("Oznacz wszystkie jako przeczytane", "Mark all as read")}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="ib-empty">{t("Tu pojawią się wybory zdjęć, zamówienia, wpłaty, akceptacje albumów, podpisane umowy i inne ważne rzeczy.", "Photo picks, orders, payments, album approvals, signed contracts and other important things will show up here.")}</p>
          ) : (
            <ul className="ib-list">
              {items.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    className={i.read ? "ib-item" : "ib-item new"}
                    onClick={async () => {
                      if (!i.read) {
                        setItems(items.map((x) => (x.id === i.id ? { ...x, read: true } : x)));
                        setUnread(Math.max(0, unread - 1));
                        mark({ id: i.id });
                      }
                      setOpen(false);
                      if (i.url) router.push(i.url);
                    }}
                  >
                    <span className={`ib-ico k-${i.kind}`} aria-hidden="true">
                      {ICON[i.kind] ?? "•"}
                    </span>
                    <span className="ib-body">
                      <b>{lang === "en" && i.en ? i.en.title : i.title}</b>
                      {(lang === "en" && i.en ? i.en.text : i.text) && <small>{lang === "en" && i.en ? i.en.text : i.text}</small>}
                      <em>{ago(i.at)}</em>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <a href="/panel/konto?tab=powiadomienia" className="ib-push" onClick={() => setOpen(false)}>
            <span aria-hidden="true">📱</span> {t("Powiadomienia na telefonie", "Phone notifications")} →
          </a>
        </div>
      )}
    </div>
  );
}
