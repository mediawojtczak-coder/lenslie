"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio/zamek", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string; qr?: string; secret?: string } | null) ?? { error: "Brak połączenia." };
}

const Safety = () => (
  <ul className="lk-safe">
    <li>Twoich klientów, umów, faktur i notatek nie widzi nikt poza Tobą – nie ma ich w galeriach ani na żadnej publicznej stronie.</li>
    <li>Para widzi tylko swoją umowę i ankietę – pod prywatnym linkiem, którego nie da się odgadnąć.</li>
    <li>Połączenie jest szyfrowane, a dane trzymamy na zaszyfrowanych dyskach. Token KSeF zapisujemy dodatkowo zaszyfrowany osobnym kluczem.</li>
    <li>Nawet jeśli ktoś pozna hasło do Twojego konta, bez PIN-u albo kodu z telefonu nie otworzy Studio.</li>
  </ul>
);

// Wymuszone zabezpieczenie Studio: pierwsze ustawienie (PIN lub Google Authenticator) albo odblokowanie
export default function StudioLock({ mode, type, expired }: { mode: "setup" | "unlock"; type?: "pin" | "totp"; expired?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<"pin" | "totp">("pin");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [code, setCode] = useState("");
  const [totp, setTotp] = useState<{ qr: string; secret: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(expired ? "Link do resetu wygasł albo był już użyty. Poproś o nowy." : "");
  const [msg, setMsg] = useState("");
  const done = () => router.refresh();
  const go = async (body: Record<string, unknown>, after?: (d: Awaited<ReturnType<typeof post>>) => void) => {
    setBusy(true);
    setErr("");
    setMsg("");
    const d = await post(body);
    setBusy(false);
    if (!d.ok) return setErr(d.error ?? "Coś poszło nie tak.");
    (after ?? done)(d);
  };

  return (
    <div className="lk">
      <div className="lk-card">
        <div className="lk-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
            <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
        {mode === "unlock" ? (
          <>
            <h1>Studio jest zablokowane</h1>
            <p className="lk-lead">{type === "totp" ? "Wpisz 6-cyfrowy kod z aplikacji Google Authenticator." : "Wpisz swój PIN do Studio."}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                go({ action: "unlock", code });
              }}
            >
              <input className="lk-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" autoFocus type="password" placeholder="••••" aria-label={type === "totp" ? "Kod" : "PIN"} />
              <button type="submit" className="lk-btn" disabled={busy || code.length < 4}>
                {busy ? "Sprawdzam…" : "Odblokuj"}
              </button>
            </form>
            <button type="button" className="lk-link" disabled={busy} onClick={() => go({ action: "forgot" }, () => setMsg("Wysłaliśmy link do resetu na adres e-mail Twojego konta (ważny 30 minut)."))}>
              {type === "totp" ? "Nie mam dostępu do telefonu" : "Nie pamiętam PIN-u"}
            </button>
            <p className="lk-note">Studio odblokowuje się na 12 godzin na tym urządzeniu.</p>
          </>
        ) : (
          <>
            <h1>Zabezpiecz swoje Studio</h1>
            <p className="lk-lead">Zanim zaczniesz, ustaw dodatkowe zabezpieczenie. Będziesz o nie pytany przy wejściu do Studio – Galerie działają jak dotąd.</p>
            <div className="lk-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={kind === "pin"} className={kind === "pin" ? "on" : ""} onClick={() => setKind("pin")}>
                PIN
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kind === "totp"}
                className={kind === "totp" ? "on" : ""}
                onClick={() => {
                  setKind("totp");
                  if (!totp) go({ action: "totp-start" }, (d) => setTotp({ qr: d.qr!, secret: d.secret! }));
                }}
              >
                Google Authenticator <small>bezpieczniej</small>
              </button>
            </div>
            {kind === "pin" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  go({ action: "setup-pin", pin, pin2 });
                }}
              >
                <input className="lk-code" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" type="password" placeholder="PIN (4–8 cyfr)" aria-label="PIN" autoFocus />
                <input className="lk-code" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" type="password" placeholder="Powtórz PIN" aria-label="Powtórz PIN" />
                <button type="submit" className="lk-btn" disabled={busy || pin.length < 4}>
                  {busy ? "Zapisuję…" : "Ustaw PIN"}
                </button>
              </form>
            ) : (
              <div className="lk-totp">
                <ol>
                  <li>Zainstaluj Google Authenticator (albo Microsoft Authenticator) na telefonie.</li>
                  <li>Zeskanuj kod QR w aplikacji.</li>
                  <li>Wpisz 6 cyfr, które pokaże aplikacja.</li>
                </ol>
                {totp ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={totp.qr} alt="Kod QR do Google Authenticator" width={180} height={180} />
                    <p className="lk-secret">
                      Nie możesz zeskanować? Wpisz klucz ręcznie: <b>{totp.secret}</b>
                    </p>
                  </>
                ) : (
                  <p className="lk-note">Przygotowuję kod…</p>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    go({ action: "totp-confirm", code });
                  }}
                >
                  <input className="lk-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder="6 cyfr z aplikacji" aria-label="Kod z aplikacji" />
                  <button type="submit" className="lk-btn" disabled={busy || code.length !== 6 || !totp}>
                    {busy ? "Sprawdzam…" : "Potwierdź i włącz"}
                  </button>
                </form>
              </div>
            )}
          </>
        )}
        {msg && <p className="lk-msg">{msg}</p>}
        {err && <p className="lk-err">{err}</p>}
        <details className="lk-more">
          <summary>Kto widzi moje dane w Studio?</summary>
          <Safety />
        </details>
      </div>
    </div>
  );
}
