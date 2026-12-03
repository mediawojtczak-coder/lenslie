"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useStudioLang } from "@/components/StudioLangProvider";

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio/zamek", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string; qr?: string; secret?: string } | null) ?? { error: "Brak połączenia. / No connection." };
}

const Safety = ({ en }: { en: boolean }) =>
  en ? (
    <ul className="lk-safe">
      <li>Nobody but you can see your clients, contracts and notes – they're not in your galleries or on any public page.</li>
      <li>Your clients only see their own contract and questionnaire – at a private link that can't be guessed.</li>
      <li>The connection is encrypted and your data is stored on encrypted disks in the European Union.</li>
      <li>Even if someone learns your account password, they can't open Studio without your PIN or the code from your phone.</li>
    </ul>
  ) : (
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
  const en = useStudioLang() === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const [kind, setKind] = useState<"pin" | "totp">("pin");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [code, setCode] = useState("");
  const [totp, setTotp] = useState<{ qr: string; secret: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(expired ? t("Link do resetu wygasł albo był już użyty. Poproś o nowy.", "The reset link has expired or was already used. Request a new one.") : "");
  const [msg, setMsg] = useState("");
  const done = () => router.refresh();
  const go = async (body: Record<string, unknown>, after?: (d: Awaited<ReturnType<typeof post>>) => void) => {
    setBusy(true);
    setErr("");
    setMsg("");
    const d = await post(body);
    setBusy(false);
    if (!d.ok) return setErr(d.error ?? t("Coś poszło nie tak.", "Something went wrong."));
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
            <h1>{t("Studio jest zablokowane", "Studio is locked")}</h1>
            <p className="lk-lead">{type === "totp" ? t("Wpisz 6-cyfrowy kod z aplikacji Google Authenticator.", "Enter the 6-digit code from Google Authenticator.") : t("Wpisz swój PIN do Studio.", "Enter your Studio PIN.")}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                go({ action: "unlock", code });
              }}
            >
              <input className="lk-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" autoComplete="one-time-code" autoFocus type="password" placeholder="••••" aria-label={type === "totp" ? t("Kod", "Code") : "PIN"} />
              <button type="submit" className="lk-btn" disabled={busy || code.length < 4}>
                {busy ? t("Sprawdzam…", "Checking…") : t("Odblokuj", "Unlock")}
              </button>
            </form>
            <button type="button" className="lk-link" disabled={busy} onClick={() => go({ action: "forgot" }, () => setMsg(t("Wysłaliśmy link do resetu na adres e-mail Twojego konta (ważny 30 minut).", "We've sent a reset link to your account e-mail (valid for 30 minutes).")))}>
              {type === "totp" ? t("Nie mam dostępu do telefonu", "I can't access my phone") : t("Nie pamiętam PIN-u", "I forgot my PIN")}
            </button>
            <p className="lk-note">{t("Studio odblokowuje się na 12 godzin na tym urządzeniu.", "Studio stays unlocked for 12 hours on this device.")}</p>
          </>
        ) : (
          <>
            <h1>{t("Zabezpiecz swoje Studio", "Secure your Studio")}</h1>
            <p className="lk-lead">{t("Zanim zaczniesz, ustaw dodatkowe zabezpieczenie. Będziesz o nie pytany przy wejściu do Studio – Galerie działają jak dotąd.", "Before you start, set up extra protection. You'll be asked for it when opening Studio – Galleries work as before.")}</p>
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
                Google Authenticator <small>{t("bezpieczniej", "more secure")}</small>
              </button>
            </div>
            {kind === "pin" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  go({ action: "setup-pin", pin, pin2 });
                }}
              >
                <input className="lk-code" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" type="password" placeholder={t("PIN (4–8 cyfr)", "PIN (4–8 digits)")} aria-label="PIN" autoFocus />
                <input className="lk-code" value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, "").slice(0, 8))} inputMode="numeric" type="password" placeholder={t("Powtórz PIN", "Repeat PIN")} aria-label={t("Powtórz PIN", "Repeat PIN")} />
                <button type="submit" className="lk-btn" disabled={busy || pin.length < 4}>
                  {busy ? t("Zapisuję…", "Saving…") : t("Ustaw PIN", "Set PIN")}
                </button>
              </form>
            ) : (
              <div className="lk-totp">
                <ol>
                  <li>{t("Zainstaluj Google Authenticator (albo Microsoft Authenticator) na telefonie.", "Install Google Authenticator (or Microsoft Authenticator) on your phone.")}</li>
                  <li>{t("Zeskanuj kod QR w aplikacji.", "Scan the QR code in the app.")}</li>
                  <li>{t("Wpisz 6 cyfr, które pokaże aplikacja.", "Enter the 6 digits the app shows.")}</li>
                </ol>
                {totp ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={totp.qr} alt={t("Kod QR do Google Authenticator", "QR code for Google Authenticator")} width={180} height={180} />
                    <p className="lk-secret">
                      {t("Nie możesz zeskanować? Wpisz klucz ręcznie:", "Can't scan it? Enter the key manually:")} <b>{totp.secret}</b>
                    </p>
                  </>
                ) : (
                  <p className="lk-note">{t("Przygotowuję kod…", "Preparing the code…")}</p>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    go({ action: "totp-confirm", code });
                  }}
                >
                  <input className="lk-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" placeholder={t("6 cyfr z aplikacji", "6 digits from the app")} aria-label={t("Kod z aplikacji", "Code from the app")} />
                  <button type="submit" className="lk-btn" disabled={busy || code.length !== 6 || !totp}>
                    {busy ? t("Sprawdzam…", "Checking…") : t("Potwierdź i włącz", "Confirm and turn on")}
                  </button>
                </form>
              </div>
            )}
          </>
        )}
        {msg && <p className="lk-msg">{msg}</p>}
        {err && <p className="lk-err">{err}</p>}
        <details className="lk-more">
          <summary>{t("Kto widzi moje dane w Studio?", "Who can see my data in Studio?")}</summary>
          <Safety en={en} />
        </details>
      </div>
    </div>
  );
}
