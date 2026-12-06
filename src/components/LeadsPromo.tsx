"use client";

import { useState } from "react";
import Link from "next/link";

// Baner „Nowość: Polecenia” w panelu – dla fotografów ze Studio, którzy jeszcze nie włączyli Poleceń
export default function LeadsPromo() {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const close = () => {
    setHidden(true);
    fetch("/api/leads/promo", { method: "POST" }).catch(() => undefined);
  };
  return (
    <div className="lp-promo">
      <button type="button" className="lp-promo-x" aria-label="Zamknij" onClick={close}>
        ×
      </button>
      <div>
        <div className="lp-promo-k">NOWOŚĆ W LENSLIE STUDIO · POLECENIA</div>
        <h2>
          Klienci na Twoje <em>wolne dni</em> – od innych fotografów.
        </h2>
        <p>Fotografowie z Lenslie przekazują sobie zapytania na zajęte terminy. Włącz Polecenia, a dostaniesz powiadomienie, gdy ktoś szuka fotografa na dzień, w który masz wolne. Sam też polecaj klientów – za każdą podpisaną umowę dostajesz 200 zł.</p>
        <div className="lp-promo-pts">
          <span>Bez opłat na start</span>
          <span>250 zł tylko po podpisanej umowie</span>
          <span>Włączenie w minutę</span>
        </div>
      </div>
      <div className="lp-promo-cta">
        <Link href="/panel/studio/polecenia" className="lp-promo-btn">
          Włącz Polecenia
        </Link>
        <button type="button" className="lp-promo-later" onClick={close}>
          Może później
        </button>
      </div>
    </div>
  );
}
