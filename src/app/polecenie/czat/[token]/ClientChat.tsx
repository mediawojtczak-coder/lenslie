"use client";

import { useEffect, useRef, useState } from "react";

type Msg = { id: string; from: "pro" | "client"; text: string; at: string; file?: { id: string; name: string; size: number } };
type Taker = { uid: string; name: string; site: string | null; city: string; revealed: boolean; msgs: Msg[]; unread: number; deal: boolean };
type Data = { lead: { names: string; withdrawn: boolean; deal: string | null; answer: string | null }; takers: Taker[] };

const time = (iso: string) => new Intl.DateTimeFormat("pl-PL", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" }).format(new Date(iso));
const ini = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0]?.toUpperCase())
    .join("");

// Czat klienta z (najwyżej trzema) fotografami – odświeżany na żywo
export default function ClientChat({ token, open, title, couple, fresh, thanks }: { token: string; open: string | null; title: string; couple: boolean; fresh: boolean; thanks: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [cur, setCur] = useState<string | null>(open);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const you = couple ? "Wasz" : "Twój";

  useEffect(() => {
    let stop = false;
    const load = async () => {
      if (document.hidden) return;
      const res = await fetch(`/api/leads/chat?t=${token}${cur ? `&p=${cur}` : ""}`, { cache: "no-store" }).catch(() => null);
      if (!res?.ok || stop) return;
      const d = (await res.json()) as Data;
      setData(d);
      setCur((c) => c ?? d.takers[0]?.uid ?? null);
    };
    load();
    const t = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [token, cur]);
  const t = data?.takers.find((x) => x.uid === cur) ?? null;
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [t?.msgs.length, cur]);

  async function post(url: string, body: object) {
    setBusy(true);
    setErr("");
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const d = await res?.json().catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setErr(d?.error ?? "Nie udało się. Spróbuj jeszcze raz.");
      return null;
    }
    return d;
  }
  async function send() {
    if (!text.trim() || !cur) return;
    const d = await post("/api/leads/chat", { t: token, p: cur, text });
    if (d) {
      setData(d);
      setText("");
    }
  }
  async function reveal() {
    if (!t || !confirm(`${t.name} zobaczy ${couple ? "Wasz" : "Twój"} numer telefonu i e-mail. Pozostali fotografowie – nie. Pokazać?`)) return;
    if (await post("/api/leads/reveal", { t: token, p: t.uid })) setData((d) => (d ? { ...d, takers: d.takers.map((x) => (x.uid === t.uid ? { ...x, revealed: true } : x)) } : d));
  }
  async function withdraw() {
    if (!confirm("Wycofać zgłoszenie? Usuniemy Wasze dane i rozmowy z fotografami. Tego nie da się cofnąć.")) return;
    if (await post("/api/leads/withdraw", { t: token })) window.location.reload();
  }

  if (!data) return <p className="lc-p" style={{ marginTop: 40 }}>Wczytuję…</p>;
  if (data.lead.withdrawn)
    return (
      <div className="lc-box lc-wait" style={{ marginTop: 30 }}>
        <b>Zgłoszenie wycofane</b>
        <p className="lc-p">Usunęliśmy dane kontaktowe i rozmowy z fotografami.</p>
      </div>
    );

  return (
    <>
      <h1 style={{ fontSize: 34, margin: "22px 0 6px" }}>{data.takers.length ? `${couple ? "Wasi" : "Twoi"} fotografowie` : "Szukamy fotografa…"}</h1>
      <p className="lc-p" style={{ marginBottom: 12 }}>{title}</p>
      {thanks && <p className="lc-ok">Dziękujemy za odpowiedź!</p>}
      {fresh && !data.takers.length && <p className="lc-ok">Gotowe! Zapytanie trafiło do fotografów z wolnym terminem.</p>}

      {!data.takers.length ? (
        <div className="lc-box lc-wait">
          <b>Czekamy na fotografów</b>
          <p className="lc-p" style={{ margin: 0 }}>
            Gdy fotograf napisze, dostaniesz maila – ta strona też odświeży się sama. Zapisz ją albo wróć do niej z linku w mailu.
          </p>
        </div>
      ) : (
        <>
          <div className="lc-tabs" style={{ gridTemplateColumns: `repeat(${Math.max(data.takers.length, 1)}, 1fr)` }}>
            {data.takers.map((x) => (
              <button type="button" key={x.uid} className={x.uid === cur ? "lc-tab on" : "lc-tab"} onClick={() => setCur(x.uid)}>
                <i>{ini(x.name) || "F"}</i>
                {x.name}
                {x.unread > 0 && x.uid !== cur && <em>{x.unread}</em>}
              </button>
            ))}
          </div>
          {t && (
            <div className="lc-box" style={{ padding: 14 }}>
              {t.site && (
                <a className="lc-site" href={t.site} target="_blank" rel="noopener noreferrer nofollow">
                  Portfolio: {t.site.replace(/^https?:\/\//, "")} ↗
                </a>
              )}
              <div className="lc-msgs" ref={box}>
                {t.msgs.map((m) =>
                  m.text.startsWith("✓ ") ? (
                    <p key={m.id} className="lc-m sys">
                      ✓ Pokazano numer telefonu i e-mail
                    </p>
                  ) : (
                    <div key={m.id} style={{ display: "contents" }}>
                      {m.file && (
                        <a className="lc-file" href={`/api/leads/file?t=${token}&p=${t.uid}&f=${m.file.id}`} target="_blank" rel="noopener">
                          <span className="lc-file-ic">PDF</span>
                          <span>
                            <b>{m.file.name}</b>
                            <small>{(m.file.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB · otwórz</small>
                          </span>
                        </a>
                      )}
                      {m.text && <div className={m.from === "client" ? "lc-m me" : "lc-m them"}>{m.text}</div>}
                      <div className={m.from === "client" ? "lc-t r" : "lc-t"}>{time(m.at)}</div>
                    </div>
                  ),
                )}
              </div>
              {!t.revealed && (
                <div className="lc-reveal">
                  <b>Chcesz porozmawiać przez telefon?</b>
                  <span>
                    {t.name} zobaczy {you.toLowerCase()} numer i e-mail. Pozostali fotografowie – nie.
                  </span>
                  <button type="button" className="lc-btn gold" style={{ padding: 12 }} onClick={reveal} disabled={busy}>
                    Pokaż mój numer: {t.name}
                  </button>
                </div>
              )}
              <div className="lc-send">
                <textarea
                  value={text}
                  placeholder={`Napisz do: ${t.name}…`}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <button type="button" onClick={send} disabled={busy || !text.trim()} aria-label="Wyślij">
                  ➤
                </button>
              </div>
              {err && <p className="lc-err">{err}</p>}
            </div>
          )}
        </>
      )}
      <p className="lc-foot">
        Ta strona jest tylko dla {couple ? "Was" : "Ciebie"} – nie udostępniaj linku. <br />
        <button type="button" onClick={withdraw}>
          Wycofaj zgłoszenie i usuń dane
        </button>
      </p>
    </>
  );
}
