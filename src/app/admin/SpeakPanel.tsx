"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// „Głośny panel” – czyta nowe zdarzenia Lenslie na głos polskim głosem urządzenia (tylko admin, ustawienia w tej przeglądarce)
type Ev = { id: string; at: string; title: string; body: string };
type Kind = "konta" | "platnosci" | "galerie" | "odbitki" | "sprzedaz" | "wybory";
const KINDS: { id: Kind; label: string }[] = [
  { id: "konta", label: "Nowi fotografowie" },
  { id: "platnosci", label: "Płatności i doładowania" },
  { id: "galerie", label: "Galerie (nowe, przedłużenia)" },
  { id: "odbitki", label: "Odbitki" },
  { id: "sprzedaz", label: "Sprzedaż zdjęć" },
  { id: "wybory", label: "Klient wysłał wybór zdjęć" },
];
type Settings = { on: boolean; kinds: Kind[]; quiet: boolean; voice: string; rate: number };
const DEF: Settings = { on: false, kinds: KINDS.map((k) => k.id), quiet: true, voice: "", rate: 1 };
const LS = "lenslie_speak";

function kindOf(title: string): Kind {
  if (title.includes("👤")) return "konta";
  if (title.includes("🖼️")) return "galerie";
  if (title.includes("🖨️")) return "odbitki";
  if (title.includes("📸")) return "sprzedaz";
  if (title.includes("✅")) return "wybory";
  return "platnosci";
}

// Tekst do czytania: bez emoji i adresów e-mail, kwoty po polsku („30 złotych 50 groszy”)
function speakable(e: Ev) {
  const money = (s: string) =>
    s.replace(/(\d[\d\s]*)(?:,(\d{2}))?\s*zł/g, (_m, a: string, g?: string) => {
      const zl = a.replace(/\s/g, "");
      return g && g !== "00" ? `${zl} złotych ${Number(g)} groszy` : `${zl} złotych`;
    });
  const clean = (s: string) =>
    money(s)
      .replace(/[\p{Extended_Pictographic}️]/gu, "")
      .replace(/\S+@\S+/g, "")
      .replace(/\(ok\.[^)]*\)/g, "")
      .replace(/[–—]\s*$/g, "")
      .replace(/\s+[–—]\s+/g, ", ")
      .replace(/[()„”"]/g, "")
      .replace(/\s&\s/g, " i ")
      .replace(/\s+,/g, ",")
      .replace(/:\s*$/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  const body = clean(e.body).replace(/^Lenslie,\s*/, "").replace(/[,:\s]+$/, "");
  return `Lenslie. ${clean(e.title)}${body ? `. ${body}` : ""}.`;
}

export default function SpeakPanel() {
  const [s, setS] = useState<Settings>(DEF);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [last, setLast] = useState<string>("");
  const [status, setStatus] = useState("");
  const since = useRef<string>("");
  const sRef = useRef(s);
  sRef.current = s;
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS);
      if (raw) setS({ ...DEF, ...JSON.parse(raw) });
    } catch {
      /* brak pamięci przeglądarki */
    }
    if (!("speechSynthesis" in window)) return;
    const load = () => setVoices(speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("pl")));
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const save = (next: Settings) => {
    setS(next);
    try {
      localStorage.setItem(LS, JSON.stringify(next));
    } catch {
      /* ignoruj */
    }
  };

  const say = useCallback(
    (text: string) => {
      if (!("speechSynthesis" in window)) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "pl-PL";
      const v = voices.find((x) => x.voiceURI === sRef.current.voice) ?? voices[0];
      if (v) u.voice = v;
      u.rate = sRef.current.rate;
      speechSynthesis.speak(u);
    },
    [voices],
  );

  // Co 20 s pobieramy nowe zdarzenia; pierwsze pobranie tylko ustawia punkt startu (nie czyta starych)
  useEffect(() => {
    if (!s.on) return;
    let stop = false;
    async function tick(first: boolean) {
      try {
        const r = await fetch(`/api/admin/feed${since.current ? `?since=${encodeURIComponent(since.current)}` : ""}`, { cache: "no-store" });
        if (!r.ok) {
          setStatus("Brak połączenia z Lenslie – spróbuję ponownie.");
          return;
        }
        const d = (await r.json()) as { events: Ev[]; now: string };
        if (first || !since.current) {
          since.current = d.events.length ? d.events[d.events.length - 1].at : d.now;
          setStatus("Nasłuchuję nowych zdarzeń…");
          return;
        }
        for (const e of d.events) {
          since.current = e.at > since.current ? e.at : since.current;
          const cfg = sRef.current;
          const h = new Date().getHours();
          setLast(`${new Date(e.at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })} · ${e.title}`);
          if (!cfg.kinds.includes(kindOf(e.title))) continue;
          if (cfg.quiet && (h >= 22 || h < 8)) continue;
          say(speakable(e));
        }
        setStatus("Nasłuchuję nowych zdarzeń…");
      } catch {
        setStatus("Brak połączenia z Lenslie – spróbuję ponownie.");
      }
    }
    since.current = "";
    tick(true);
    const t = setInterval(() => !stop && tick(false), 20000);
    // ekran nie gaśnie, póki panel czyta (jeśli przeglądarka pozwala)
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => (lock = l)).catch(() => undefined);
    return () => {
      stop = true;
      clearInterval(t);
      lock?.release().catch(() => undefined);
    };
  }, [s.on, say]);

  if (!supported) return <p className="hint-inline">Ta przeglądarka nie potrafi czytać tekstu na głos.</p>;

  return (
    <div className="speak-panel">
      <label className="speak-switch">
        <input
          type="checkbox"
          checked={s.on}
          onChange={(e) => {
            save({ ...s, on: e.target.checked });
            if (e.target.checked) say("Lenslie. Głośny panel włączony.");
            else speechSynthesis.cancel();
          }}
        />
        <span>
          <strong>Czytaj zdarzenia na głos</strong>
          <small>Działa, dopóki ta strona jest otwarta na tym urządzeniu (np. Mac, iPad, stary telefon na ładowarce).</small>
        </span>
      </label>

      <fieldset className="speak-kinds">
        <legend>Co czytać</legend>
        {KINDS.map((k) => (
          <label key={k.id}>
            <input
              type="checkbox"
              checked={s.kinds.includes(k.id)}
              onChange={(e) => save({ ...s, kinds: e.target.checked ? [...s.kinds, k.id] : s.kinds.filter((x) => x !== k.id) })}
            />
            {k.label}
          </label>
        ))}
      </fieldset>

      <div className="speak-row">
        <label>
          <input type="checkbox" checked={s.quiet} onChange={(e) => save({ ...s, quiet: e.target.checked })} /> Cisza nocna 22:00–8:00
        </label>
        <label>
          Głos{" "}
          <select value={s.voice} onChange={(e) => save({ ...s, voice: e.target.value })}>
            {voices.length === 0 && <option value="">domyślny polski</option>}
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tempo{" "}
          <select value={String(s.rate)} onChange={(e) => save({ ...s, rate: Number(e.target.value) })}>
            <option value="0.85">wolniej</option>
            <option value="1">normalnie</option>
            <option value="1.15">szybciej</option>
          </select>
        </label>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => say(speakable({ id: "t", at: "", title: "💰 Doładowanie salda: 30,00 zł", body: "Lenslie – doładowanie konta 30 zł – foto@example.com" }))}
        >
          Posłuchaj przykładu
        </button>
      </div>
      {s.on && <p className="hint-inline">{status}{last ? ` Ostatnie: ${last}` : ""}</p>}
    </div>
  );
}
