"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ADS_ID, ADS_STUDIO_LABEL } from "@/lib/ads";
import { useStudioLang } from "@/components/StudioLangProvider";

const FEATURES: [string, string][] = [
  ["Umowy online", "Para podpisuje umowę w przeglądarce – bez drukowania i skanów. Własne wzory umów."],
  ["Klienci i kalendarz", "Wszystkie zlecenia w jednym miejscu, kilka zleceń w jeden dzień, kalendarz w telefonie."],
  ["Faktury z KSeF", "Wystawiasz fakturę przy kliencie i wysyłasz ją prosto do KSeF."],
  ["Ankieta dla pary", "Para wypełnia szczegóły dnia ślubu, a Ty dostajesz przypomnienie, gdy czegoś brakuje."],
  ["Bony podarunkowe", "Sprzedajesz bony na sesję, pieniądze trafiają prosto do Ciebie."],
  ["Ekipa, zadania i dyski", "Przypisujesz drugiego fotografa, pilnujesz zadań i wiesz, na którym dysku są zdjęcia."],
];
const FEATURES_EN: [string, string][] = [
  ["Online contracts", "Clients sign the contract in their browser – no printing or scanning. Use your own contract templates."],
  ["Clients & calendar", "All your jobs in one place, several jobs on one day, and a calendar on your phone."],
  ["Payments & deposits", "Clients see your payment details after signing, and you record each payment with one click."],
  ["Client questionnaire", "Clients fill in the details of their day, and you get a reminder when something's missing."],
  ["Gift vouchers", "Sell shoot vouchers online – the money goes straight to you."],
  ["Crew, tasks & disks", "Assign a second shooter, keep on top of tasks and know which disk the photos are on."],
];

// Ekran dla fotografa bez dostępu do Studio: darmowe miejsce w becie (ograniczona liczba)
export default function StudioJoin({ left, total, waiting }: { left: number; total: number; waiting: boolean }) {
  const router = useRouter();
  const en = useStudioLang() === "en";
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"" | "full" | "error">(waiting ? "full" : "");
  async function join() {
    setBusy(true);
    try {
      const r = await fetch("/api/studio/miejsce", { method: "POST" });
      const d = await r.json();
      if (d.result === "ok" && ADS_STUDIO_LABEL) {
        // konwersja Google Ads „Miejsce w Lenslie Studio” (tag działa tylko po zgodzie na cookie)
        const w = window as unknown as { gtag?: (...a: unknown[]) => void };
        w.gtag?.("event", "conversion", { send_to: `${ADS_ID}/${ADS_STUDIO_LABEL}` });
      }
      if (d.result === "ok" || d.result === "already") router.refresh();
      else if (d.result === "full") setState("full");
      else setState("error");
    } catch {
      setState("error");
    } finally {
      setBusy(false);
    }
  }
  const pct = Math.round(((total - left) / total) * 100);
  return (
    <div className="sj">
      <section className="settings-card sj-hero">
        <p className="sj-kicker">{en ? "New · beta" : "Nowość · wersja beta"}</p>
        <h1>Lenslie Studio</h1>
        <p className="sj-lead">
          {en
            ? "Everything for your clients in one place: from the contract and deposit, through the questionnaire and calendar, to delivering the photos. Free during the beta."
            : "Cała obsługa klienta w jednym miejscu: od umowy i zadatku, przez ankietę i kalendarz, po fakturę i wydanie zdjęć. W wersji beta – za darmo."}
        </p>
        <div className="sj-seats">
          <div className="sj-bar">
            <span style={{ width: `${Math.min(100, Math.max(4, pct))}%` }} />
          </div>
          <p>
            {en ? (
              left > 0 ? (
                <>
                  <b>{left}</b> of {total} free seats left
                </>
              ) : (
                <>All {total} seats are taken</>
              )
            ) : left > 0 ? (
              <>
                Zostało <b>{left}</b> z {total} darmowych miejsc
              </>
            ) : (
              <>Wszystkie {total} miejsc jest zajętych</>
            )}
          </p>
        </div>
        {state === "full" || left === 0 ? (
          <p className="sj-wait">{state === "full" ? (en ? "You're on the waiting list – we'll let you know when a seat frees up." : "Jesteś na liście oczekujących – damy znać, gdy zwolni się miejsce.") : ""}</p>
        ) : null}
        {state !== "full" && (
          <button type="button" className="btn btn-dark sj-btn" disabled={busy} onClick={join}>
            {busy ? (en ? "Turning on…" : "Włączam…") : left > 0 ? (en ? "Turn on Studio for free" : "Włącz Studio za darmo") : en ? "Put me on the waiting list" : "Zapisz mnie na listę oczekujących"}
          </button>
        )}
        {state === "error" && <p className="st-err">{en ? "Something went wrong. Please try again in a moment." : "Nie udało się. Spróbuj jeszcze raz za chwilę."}</p>}
        {en ? (
          <p className="sj-note">
            Free during the beta. Everyone who helps us develop Studio – uses it and tells us what's missing – gets <b>a free year</b> after the beta, and the most active users get <b>lifetime access</b>. Only you can see your clients' data, and it always stays yours. A seat with no clients for 30 days goes to the next person on the waiting list (we'll warn you a week before).
          </p>
        ) : (
        <p className="sj-note">
          Darmowe w okresie beta. Kto pomoże nam rozwijać Studio – korzysta z niego i pisze, czego brakuje – po becie dostanie <b>rok abonamentu za darmo</b>, a najbardziej aktywni <b>dostęp dożywotnio</b>. Dane klientów widzisz tylko Ty i zawsze zostają Twoje. Miejsce, w którym przez 30 dni nie pojawi się żaden klient, przechodzi na kolejną osobę z listy oczekujących (uprzedzimy Cię tydzień wcześniej).
        </p>
        )}
      </section>
      <section className="sj-grid">
        {(en ? FEATURES_EN : FEATURES).map(([h, p]) => (
          <div key={h} className="settings-card sj-card">
            <h3>{h}</h3>
            <p>{p}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
