"use client";

import { useState } from "react";

// Własne powiadomienie push do fotografów (wszyscy / Studio / wybrani / test do siebie)
export default function BroadcastForm({ all, studio }: { all: number; studio: number }) {
  const [target, setTarget] = useState("me");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const count = target === "all" ? `${all} fotografów` : target === "studio" ? `${studio} fotografów ze Studio` : target === "me" ? "tylko do Ciebie (test)" : "wybranych fotografów";
  return (
    <form
      method="post"
      action="/api/admin/broadcast"
      onSubmit={(e) => {
        if (target !== "me" && !confirm(`Wysłać powiadomienie „${title}” – ${count}? Tego nie da się cofnąć.`)) e.preventDefault();
      }}
      style={{ display: "grid", gap: 10, maxWidth: 640 }}
    >
      <label>
        Tytuł (widoczny na telefonie)
        <input name="title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. ✦ Nowość: Polecenia" className="input" style={{ width: "100%" }} />
      </label>
      <label>
        Treść
        <textarea name="text" maxLength={300} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Krótko – telefon pokazuje ok. 2 linijki" style={{ width: "100%" }} />
      </label>
      <label>
        Link po kliknięciu (opcjonalnie)
        <input name="url" placeholder="np. /panel/studio/polecenia albo https://www.lenslie.com/cennik" className="input" style={{ width: "100%" }} />
      </label>
      <fieldset style={{ border: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 14 }}>
        {[
          ["me", "Test – tylko do mnie"],
          ["all", `Wszyscy fotografowie (${all})`],
          ["studio", `Tylko Studio (${studio})`],
          ["emails", "Wybrani (e-maile)"],
        ].map(([v, l]) => (
          <label key={v} style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="radio" name="target" value={v} checked={target === v} onChange={() => setTarget(v)} /> {l}
          </label>
        ))}
      </fieldset>
      {target === "emails" && <textarea name="emails" rows={2} placeholder="adresy e-mail fotografów, oddzielone przecinkami" style={{ width: "100%" }} />}
      {target === "me" && <input type="hidden" name="emails" value="" />}
      <p className="hint-inline" style={{ margin: 0 }}>
        Wiadomość trafi do dzwoneczka w panelu, a na telefon – u fotografów, którzy włączyli powiadomienia (i nie wyłączyli „Inne ważne informacje”).
      </p>
      <div>
        <button type="submit" className="btn btn-small">
          {target === "me" ? "Wyślij test do siebie" : `Wyślij – ${count}`}
        </button>
      </div>
    </form>
  );
}
