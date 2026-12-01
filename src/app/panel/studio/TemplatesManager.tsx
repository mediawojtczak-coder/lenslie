"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PLACEHOLDERS } from "@/lib/studio-kinds";

type Tpl = { id: string; name: string; body: string; updatedAt: string };

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null) ?? { error: "Brak połączenia." };
}

function TemplateForm({ tpl, onDone }: { tpl?: Tpl; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(tpl?.name ?? "Moja umowa");
  const [body, setBody] = useState(tpl?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  function insert(key: string) {
    const el = area.current;
    const tag = `{{${key}}}`;
    if (!el) return setBody((b) => b + tag);
    const a = el.selectionStart ?? body.length;
    const b = el.selectionEnd ?? body.length;
    const next = body.slice(0, a) + tag + body.slice(b);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + tag.length, a + tag.length);
    });
  }

  async function load(f: File) {
    setErr("");
    setMsg("");
    setBusy(true);
    const fd = new FormData();
    fd.append("file", f);
    const res = await fetch("/api/studio/szablon", { method: "POST", body: fd }).catch(() => null);
    const j = (await res?.json().catch(() => null)) as { ok?: boolean; text?: string; error?: string } | null;
    setBusy(false);
    if (!j?.ok || !j.text) return setErr(j?.error ?? "Nie udało się odczytać pliku.");
    setBody(j.text);
    if (name === "Moja umowa") setName(f.name.replace(/\.(docx|txt)$/i, ""));
    setMsg("Wczytano treść. Teraz zaznacz miejsca, gdzie mają trafić dane pary (np. kropki „……”), i kliknij pole poniżej, żeby je wstawić.");
  }

  return (
    <div className="st-form st-tpl-form">
      <label htmlFor="t-n">Nazwa szablonu</label>
      <input id="t-n" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="np. Umowa ślubna 2027" />
      <label htmlFor="t-f">Wczytaj z pliku Word (.docx) albo .txt – albo wklej treść niżej</label>
      <input id="t-f" type="file" accept=".docx,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
      <label htmlFor="t-b">Treść umowy</label>
      <textarea id="t-b" ref={area} className="st-tpl-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Wklej tu swoją umowę…" />
      <p className="hint-inline" style={{ margin: "8px 0 6px" }}>
        Kliknij pole, a wstawi się w miejscu kursora. Lenslie podstawi za nie dane pary przy każdej umowie:
      </p>
      <div className="st-ph">
        {PLACEHOLDERS.map((p) => (
          <button type="button" key={p.key} onClick={() => insert(p.key)} title={`{{${p.key}}}`}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="st-actions">
        <button
          type="button"
          className="st-btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr("");
            const d = await post({ action: "template-save", templateId: tpl?.id, name, body });
            setBusy(false);
            if (!d.ok) return setErr(d.error ?? "Nie udało się zapisać.");
            onDone();
            router.refresh();
          }}
        >
          {busy ? "Chwila…" : tpl ? "Zapisz zmiany" : "Zapisz szablon"}
        </button>
        <button type="button" className="st-text" onClick={onDone}>
          Anuluj
        </button>
      </div>
      {msg && <p className="st-msg">{msg}</p>}
      {err && <p className="st-err">{err}</p>}
    </div>
  );
}

// Własne umowy fotografa: dodawanie, podmiana treści, usuwanie
export default function TemplatesManager({ templates }: { templates: Tpl[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null); // id albo "new"
  return (
    <div className="st-card" style={{ maxWidth: 860, marginTop: 18 }}>
      <h2>Twoje umowy</h2>
      <p className="hint-inline" style={{ marginTop: 0 }}>
        Dodaj swoją umowę, a przy nowym kliencie wybierzesz ją zamiast szablonu Lenslie. Możesz ją w każdej chwili podmienić – umowy już wysłane i podpisane się nie zmienią.
      </p>
      {templates.length > 0 && (
        <div className="st-tpl-list">
          {templates.map((t) =>
            editing === t.id ? (
              <TemplateForm key={t.id} tpl={t} onDone={() => setEditing(null)} />
            ) : (
              <div className="st-tpl-row" key={t.id}>
                <span>
                  <b>{t.name}</b>
                  <small>zmieniona {new Date(t.updatedAt).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" })}</small>
                </span>
                <span className="st-tpl-acts">
                  <button type="button" className="st-text" onClick={() => setEditing(t.id)}>
                    Edytuj / podmień
                  </button>
                  <button
                    type="button"
                    className="st-del"
                    onClick={async () => {
                      if (!confirm(`Usunąć szablon „${t.name}”? Umowy już wysłane się nie zmienią.`)) return;
                      await post({ action: "template-delete", templateId: t.id });
                      router.refresh();
                    }}
                  >
                    Usuń
                  </button>
                </span>
              </div>
            ),
          )}
        </div>
      )}
      {editing === "new" ? (
        <TemplateForm onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className="st-btn ghost" onClick={() => setEditing("new")} style={{ marginTop: 10 }}>
          + Dodaj swoją umowę
        </button>
      )}
    </div>
  );
}
