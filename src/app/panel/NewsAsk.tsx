"use client";

import { useState } from "react";

// Jednorazowa prośba o zgodę na nowości (pokazywana, dopóki fotograf nie wybierze „tak” albo „nie”)
export default function NewsAsk({ lang }: { lang: "pl" | "en" }) {
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const en = lang === "en";
  if (gone) return null;
  async function answer(on: boolean) {
    setBusy(true);
    await fetch("/api/account/marketing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on }) }).catch(() => undefined);
    setGone(true);
  }
  return (
    <div className="news-ask" role="region" aria-label={en ? "News" : "Nowości"}>
      <p>
        {en
          ? "Want to hear about new Lenslie features and offers by email? Occasionally, never spam – you can unsubscribe any time."
          : "Chcesz dostawać mailem informacje o nowych funkcjach i promocjach Lenslie (np. odbitki 10×15)? Rzadko, bez spamu – wypiszesz się w każdej chwili."}
      </p>
      <button type="button" className="btn btn-dark" disabled={busy} onClick={() => answer(true)}>
        {en ? "Yes, please" : "Tak, chcę"}
      </button>
      <button type="button" className="as-link" disabled={busy} onClick={() => answer(false)}>
        {en ? "No, thanks" : "Nie, dziękuję"}
      </button>
    </div>
  );
}
