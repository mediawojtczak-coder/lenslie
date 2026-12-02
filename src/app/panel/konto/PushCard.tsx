"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/components/LangProvider";
import { tr } from "@/lib/lang";

const b64ToBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
type State = "loading" | "unsupported" | "ios-install" | "denied" | "off" | "on";
type Kind = { kind: string; pl: string; en: string };
const post = (body: Record<string, unknown>) => fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

// Powiadomienia na telefonie: włączanie na tym urządzeniu i wybór, o czym powiadamiać
export default function PushCard() {
  const lang = useLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const [state, setState] = useState<State>("loading");
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [off, setOff] = useState<string[]>([]);
  const [devices, setDevices] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);

  const load = () =>
    fetch("/api/push", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setKinds(d.kinds ?? []);
        setOff(d.off ?? []);
        setDevices((d.devices ?? []).length);
      })
      .catch(() => undefined);

  useEffect(() => {
    load();
    (async () => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState(ios && !standalone ? "ios-install" : "unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        // odświeżamy wpis urządzenia na koncie (np. po wylogowaniu i ponownym zalogowaniu)
        await post({ action: "subscribe", sub: sub.toJSON(), label: label() });
        load();
      }
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const label = () => {
    const u = navigator.userAgent;
    return /iPhone/.test(u) ? "iPhone" : /iPad/.test(u) ? "iPad" : /Android/.test(u) ? "Android" : /Mac/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : t("Komputer", "Computer");
  };

  async function enable() {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "denied" : "off");
        return;
      }
      const { publicKey } = (await (await fetch("/api/push", { cache: "no-store" })).json()) as { publicKey: string };
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }));
      const res = await post({ action: "subscribe", sub: sub.toJSON(), label: label() });
      if (!res.ok) throw new Error();
      setState("on");
      setMsg(t("Włączone. Za chwilę przyjdzie powiadomienie testowe.", "On. A test notification is on its way."));
      await post({ action: "test" });
      load();
    } catch {
      setErr(t("Nie udało się włączyć powiadomień. Spróbuj jeszcze raz.", "Could not turn on notifications. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  async function disable() {
    setBusy(true);
    setMsg("");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await post({ action: "unsubscribe", endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setState("off");
      load();
    } finally {
      setBusy(false);
    }
  }
  async function toggleKind(k: string, on: boolean) {
    const next = on ? off.filter((x) => x !== k) : [...off, k];
    setOff(next);
    await post({ action: "prefs", off: next }).catch(() => undefined);
  }

  return (
    <section className="settings-card pc" id="powiadomienia">
      <h2>{t("Powiadomienia na telefonie", "Phone notifications")}</h2>
      <p className="hint-inline">
        {t(
          "Wybory zdjęć, wpłaty, akceptacje albumów, podpisane umowy – wszystko, co widzisz w dzwoneczku, może od razu wyskoczyć na telefonie lub komputerze.",
          "Photo picks, payments, album approvals, signed contracts – everything from the bell can pop up on your phone or computer right away.",
        )}
      </p>

      <div className="pc-state">
        {state === "loading" && <span className="hint-inline">…</span>}
        {state === "on" && (
          <>
            <span className="pc-on">● {t("Włączone na tym urządzeniu", "On for this device")}</span>
            <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => (setBusy(true), post({ action: "test" }).finally(() => (setBusy(false), setMsg(t("Wysłane – powinno przyjść za kilka sekund.", "Sent – it should arrive in a few seconds.")))))}>
              {t("Wyślij test", "Send a test")}
            </button>
            <button type="button" className="link-quiet st-text" disabled={busy} onClick={disable}>
              {t("Wyłącz na tym urządzeniu", "Turn off on this device")}
            </button>
          </>
        )}
        {state === "off" && (
          <button type="button" className="btn btn-dark" disabled={busy} onClick={enable}>
            {busy ? t("Włączam…", "Turning on…") : t("Włącz powiadomienia na tym urządzeniu", "Turn on notifications on this device")}
          </button>
        )}
        {state === "denied" && (
          <p className="warn-inline">
            {t(
              "Powiadomienia są zablokowane w ustawieniach przeglądarki. Odblokuj je dla lenslie.com (ikona kłódki obok adresu, na iPhonie: Ustawienia → Powiadomienia → Lenslie) i odśwież stronę.",
              "Notifications are blocked in your browser settings. Allow them for lenslie.com (the padlock icon next to the address; on iPhone: Settings → Notifications → Lenslie) and refresh the page.",
            )}
          </p>
        )}
        {state === "ios-install" && (
          <div className="pc-ios">
            <b>{t("Na iPhonie najpierw dodaj Lenslie do ekranu początkowego:", "On iPhone, first add Lenslie to your Home Screen:")}</b>
            <ol>
              <li>{t("Otwórz lenslie.com w Safari.", "Open lenslie.com in Safari.")}</li>
              <li>{t("Stuknij ikonę Udostępnij (kwadrat ze strzałką).", "Tap the Share icon (square with an arrow).")}</li>
              <li>{t("Wybierz „Do ekranu początkowego”.", "Choose “Add to Home Screen”.")}</li>
              <li>{t("Otwórz Lenslie z ikony na ekranie i wróć tutaj.", "Open Lenslie from the icon and come back here.")}</li>
            </ol>
            <small>{t("Wymaga iOS 16.4 lub nowszego.", "Requires iOS 16.4 or later.")}</small>
          </div>
        )}
        {state === "unsupported" && <p className="hint-inline">{t("Ta przeglądarka nie obsługuje powiadomień. Spróbuj w Chrome, Safari lub z aplikacji Lenslie na telefonie.", "This browser does not support notifications. Try Chrome, Safari or the Lenslie app on your phone.")}</p>}
      </div>
      {devices > 0 && <p className="pc-dev">{t(`Urządzenia z włączonymi powiadomieniami: ${devices}`, `Devices with notifications on: ${devices}`)}</p>}
      {msg && <p className="pc-msg">{msg}</p>}
      {err && <p className="st-err">{err}</p>}

      {kinds.length > 0 && (
        <div className="pc-kinds">
          <h3>{t("O czym powiadamiać", "What to notify about")}</h3>
          {kinds.map((k) => (
            <label key={k.kind} className="pc-kind">
              <input type="checkbox" checked={!off.includes(k.kind)} onChange={(e) => toggleKind(k.kind, e.target.checked)} />
              <span>{lang === "en" ? k.en : k.pl}</span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
