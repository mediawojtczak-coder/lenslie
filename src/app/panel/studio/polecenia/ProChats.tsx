"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import PayButtons from "@/components/PayButtons";
import InvoiceFields from "@/components/InvoiceFields";
import type { Billing } from "@/lib/billing";

export type ConvItem = {
  id: string;
  names: string;
  type: string;
  date: string;
  city: string;
  services: string[];
  budget: string;
  note: string;
  refCity: string;
  revealed: boolean;
  deal: string | null;
  claimed: boolean;
  withdrawn: boolean;
  unread: number;
  lastAt: string;
};
type Msg = { id: string; from: "pro" | "client"; text: string; at: string };
type View = { msgs: Msg[]; clientRead: string | null; contact: { names: string; phone: string; email: string } | null; deal: string | null; withdrawn: boolean };

const EV: Record<string, string> = { slub: "Ślub", osiemnastka: "Osiemnastka", chrzciny: "Chrzciny", komunia: "Komunia", studniowka: "Studniówka", sesja: "Sesja", event: "Event / firma", inne: "Inne" };
const SERV: Record<string, string> = { zdjecia: "zdjęcia", film: "film", fotobudka: "fotobudka", dron: "dron" };
const fmt = (d: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
const time = (iso: string) => new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }).format(new Date(iso));
const initials = (n: string) =>
  n
    .split(/\s+i\s+|\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join("&");

// Rozmowy fotografa z klientami z Poleceń (odświeżane na żywo co kilka sekund)
export default function ProChats({ me, convs, open, balance, billing, fee, reward }: { me: string; convs: ConvItem[]; open: string | null; balance: number; billing: Billing; fee: number; reward: number }) {
  const [cur, setCur] = useState(open);
  const [view, setView] = useState<View | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [invoice, setInvoice] = useState<Billing>(billing);
  const [paying, setPaying] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const c = convs.find((x) => x.id === cur) ?? null;

  useEffect(() => {
    if (!cur) return;
    let stop = false;
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/leads/chat?id=${cur}`, { cache: "no-store" }).catch(() => null);
      if (!res?.ok || stop) return;
      const d = (await res.json()) as View;
      setView((v) => (v && v.msgs.length === d.msgs.length && v.contact?.phone === d.contact?.phone && v.clientRead === d.clientRead ? v : d));
    };
    setView(null);
    load();
    const t = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [cur]);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [view?.msgs.length]);

  async function sendMsg() {
    if (!text.trim() || !cur) return;
    setBusy(true);
    setErr("");
    const res = await fetch("/api/leads/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: cur, text }) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    if (res?.ok) {
      setView(d);
      setText("");
    } else setErr(d?.error ?? "Nie udało się wysłać.");
    setBusy(false);
  }

  async function pay(p: "wallet" | "p24") {
    if (!cur) return;
    setPaying(true);
    setErr("");
    try {
      const res = await fetch("/api/leads/deal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: cur, pay: p, invoice }) });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Błąd płatności");
      if (d.redirect) {
        window.location.href = d.redirect;
        return;
      }
      window.location.href = `/panel/studio/polecenia?v=rozmowy&l=${cur}&oplacone=1`;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Błąd płatności");
      setPaying(false);
    }
  }

  if (!convs.length)
    return (
      <div className="lp-empty" style={{ marginTop: 30 }}>
        <b>Nie masz jeszcze rozmów</b>
        Kliknij „Biorę zlecenie” przy kliencie w zakładce <Link href="/panel/studio/polecenia">Zlecenia</Link> – rozmowa pojawi się tutaj.
      </div>
    );

  const lastRead = view?.clientRead ?? null;
  const myLast = view ? [...view.msgs].reverse().find((m) => m.from === "pro") : null;
  return (
    <div className="lp-chat">
      <div className="lp-list">
        <h4 style={{ fontFamily: "var(--font-display), Georgia, serif", fontWeight: 400, fontSize: 22, margin: "4px 8px 12px" }}>Rozmowy</h4>
        {convs.map((x) => (
          <a
            key={x.id}
            href={`?v=rozmowy&l=${x.id}`}
            className={x.id === cur ? "lp-it on" : "lp-it"}
            onClick={(e) => {
              e.preventDefault();
              setCur(x.id);
              window.history.replaceState(null, "", `?v=rozmowy&l=${x.id}`);
            }}
          >
            <span className="lp-av">{initials(x.names) || "K"}</span>
            <span>
              <b>{x.names}</b>
              <small>
                {fmt(x.date)} · {x.city}
              </small>
            </span>
            {x.unread > 0 && x.id !== cur && <em>{x.unread}</em>}
          </a>
        ))}
      </div>

      <div className="lp-conv">
        {c && (
          <div className="lp-ch">
            <span className="lp-av">{initials(c.names) || "K"}</span>
            <div>
              <b>{c.names}</b>
              <div style={{ fontSize: 12.5, color: "#9e9287" }}>
                {EV[c.type] ?? "Wydarzenie"} · {fmt(c.date)}
              </div>
            </div>
            {!view?.contact && !c.withdrawn && <span className="lp-lock">🔒 Telefon pokaże klient, gdy zechce</span>}
          </div>
        )}
        <div className="lp-msgs" ref={box}>
          {!view && <p style={{ color: "#9e9287", textAlign: "center" }}>Wczytuję…</p>}
          {view?.withdrawn && <p className="lp-m sys">Klient wycofał zgłoszenie – rozmowa została usunięta.</p>}
          {view?.msgs.map((m) =>
            m.text.startsWith("✓ ") ? (
              <p key={m.id} className="lp-m sys">
                {m.text}
              </p>
            ) : (
              <div key={m.id} style={{ display: "contents" }}>
                <div className={m.from === "pro" ? "lp-m me" : "lp-m them"}>{m.text}</div>
                <div className={m.from === "pro" ? "lp-t r" : "lp-t"}>
                  {time(m.at)}
                  {m.from === "pro" && myLast?.id === m.id && lastRead && lastRead >= m.at ? " · przeczytane" : ""}
                </div>
              </div>
            ),
          )}
        </div>
        {!view?.withdrawn && (
          <div className="lp-in">
            <textarea
              value={text}
              placeholder="Napisz wiadomość…"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMsg();
                }
              }}
            />
            <button type="button" className="lp-btn light" onClick={sendMsg} disabled={busy || !text.trim()}>
              Wyślij
            </button>
          </div>
        )}
        {err && <p className="lp-err" style={{ padding: "0 16px 12px" }}>{err}</p>}
      </div>

      {c && (
        <div className="lp-info">
          <div className="lp-k">Zlecenie</div>
          <div style={{ fontFamily: "var(--font-display), Georgia, serif", fontSize: 32, lineHeight: 1.05, margin: "10px 0 4px" }}>{fmt(c.date)}</div>
          <div style={{ color: "#9e9287", fontSize: 13 }}>Poleca: fotograf z {c.refCity || "Lenslie"}</div>
          <div className="lp-meta">
            <div>
              <i>◆</i>
              {EV[c.type] ?? "Wydarzenie"} · {c.services.map((s) => SERV[s] ?? s).join(" i ")}
            </div>
            <div>
              <i>⌖</i>
              {c.city}
            </div>
            <div>
              <i>≈</i>Budżet: {c.budget || "do uzgodnienia"}
            </div>
          </div>
          {c.note && <p className="lp-note">„{c.note}”</p>}
          {view?.contact && (
            <div className="lp-contact">
              <b>KONTAKT OD KLIENTA</b>
              {view.contact.names}
              <br />
              {view.contact.phone && (
                <>
                  <a href={`tel:${view.contact.phone.replace(/\s/g, "")}`}>{view.contact.phone}</a>
                  <br />
                </>
              )}
              <a href={`mailto:${view.contact.email}`}>{view.contact.email}</a>
            </div>
          )}
          {(view?.deal ?? c.deal) ? (
            <p className="lp-alert ok">{(view?.deal ?? c.deal) === me ? "Umowa zgłoszona i prowizja rozliczona. Powodzenia na zleceniu!" : "Klient podpisał umowę z innym fotografem."}</p>
          ) : (
            !c.withdrawn && (
              <div className="lp-deal">
                <h4>Podpisaliście umowę?</h4>
                <p>
                  {c.claimed ? "Klient potwierdził w ankiecie, że wybrał Ciebie. " : ""}Zapłać {fee} zł prowizji za polecenie – {reward} zł trafia do fotografa, który polecił Ci klienta. Płatność z salda, BLIK-iem lub przelewem.
                </p>
                <InvoiceFields value={invoice} onChange={setInvoice} />
                <PayButtons price={fee} balance={balance} busy={paying} label="– podpisaliśmy umowę" onPay={pay} />
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
