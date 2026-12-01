"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PLACEHOLDERS, SERVICES, type Service } from "@/lib/studio-kinds";

type Tpl = { id: string; name: string; body: string; updatedAt: string; service?: Service };

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null) ?? { error: "Brak połączenia." };
}

function TemplateForm({ tpl, service, onDone }: { tpl?: Tpl; service: Service; onDone: () => void }) {
  const router = useRouter();
  const label = SERVICES.find((x) => x.id === service)?.label ?? "";
  const [name, setName] = useState(tpl?.name ?? `Umowa – ${label.toLowerCase()}`);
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

    setMsg("Wczytano treść. Teraz zaznacz miejsca, gdzie mają trafić dane pary (np. kropki „……”), i kliknij pole poniżej, żeby je wstawić.");
  }

  return (
    <div className="st-form st-tpl-form">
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
            const d = await post({ action: "template-save", templateId: tpl?.id, name, body, service });
            setBusy(false);
            if (!d.ok) return setErr(d.error ?? "Nie udało się zapisać.");
            onDone();
            router.refresh();
          }}
        >
          {busy ? "Chwila…" : tpl ? "Zapisz zmiany" : "Zapisz umowę"}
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

// Własne umowy fotografa: osobno na zdjęcia, film oraz film i zdjęcia – dodawanie, podmiana, usuwanie
export default function TemplatesManager({ templates }: { templates: Tpl[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Service | null>(null);
  return (
    <div className="st-card" style={{ maxWidth: 860, marginTop: 18 }}>
      <h2>Twoje umowy</h2>
      <p className="hint-inline" style={{ marginTop: 0 }}>
        Dodaj swoje umowy – osobno na zdjęcia, na film oraz na film i zdjęcia. Przy kliencie Lenslie samo wybierze umowę pasującą do usługi. Gdzie nie dodasz swojej, użyje szablonu Lenslie. Umowę możesz w każdej chwili podmienić – wysłane i podpisane się nie zmienią.
      </p>
      <div className="st-tpl-list">
        {SERVICES.map((sv) => {
          const t = templates.find((x) => x.service === sv.id);
          return editing === sv.id ? (
            <div key={sv.id}>
              <div className="st-tpl-row">
                <span>
                  <b>Umowa: {sv.label.toLowerCase()}</b>
                </span>
              </div>
              <TemplateForm tpl={t} service={sv.id} onDone={() => setEditing(null)} />
            </div>
          ) : (
            <div className="st-tpl-row" key={sv.id}>
              <span>
                <b>Umowa: {sv.label.toLowerCase()}</b>
                <small>
                  {t
                    ? `Twoja umowa · zmieniona ${new Date(t.updatedAt).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" })}`
                    : "Szablon Lenslie"}
                </small>
              </span>
              <span className="st-tpl-acts">
                {t ? (
                  <>
                    <button type="button" className="st-text" onClick={() => setEditing(sv.id)}>
                      Edytuj / podmień
                    </button>
                    <button
                      type="button"
                      className="st-del"
                      onClick={async () => {
                        if (!confirm(`Usunąć Twoją umowę na: ${sv.label.toLowerCase()}? Wrócisz do szablonu Lenslie. Umowy już wysłane się nie zmienią.`)) return;
                        await post({ action: "template-delete", templateId: t.id });
                        router.refresh();
                      }}
                    >
                      Usuń
                    </button>
                  </>
                ) : (
                  <button type="button" className="st-btn ghost st-btn-sm" onClick={() => setEditing(sv.id)}>
                    + Dodaj swoją
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
