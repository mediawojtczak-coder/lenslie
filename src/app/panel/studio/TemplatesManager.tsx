"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PLACEHOLDERS, SERVICES, serviceLabel, type Service } from "@/lib/studio-kinds";
import { useStudioLang } from "@/components/StudioLangProvider";
const useT = () => {
  const lang = useStudioLang();
  const en = lang === "en";
  return { lang, en, t: (pl: string, e: string) => (en ? e : pl) };
};

type Tpl = { id: string; name: string; body: string; updatedAt: string; service?: Service };

async function post(body: Record<string, unknown>) {
  const res = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  return ((await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null) ?? { error: "Brak połączenia. / No connection." };
}

function TemplateForm({ tpl, service, onDone }: { tpl?: Tpl; service: Service; onDone: () => void }) {
  const router = useRouter();
  const { lang, en, t } = useT();
  const label = serviceLabel(service, lang);
  const [name] = useState(tpl?.name ?? `${en ? "Contract" : "Umowa"} – ${label.toLowerCase()}`);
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
    if (!j?.ok || !j.text) return setErr(j?.error ?? t("Nie udało się odczytać pliku.", "Couldn't read the file."));
    setBody(j.text);

    setMsg(
      t(
        "Wczytano treść. Teraz zaznacz miejsca, gdzie mają trafić dane pary (np. kropki „……”), i kliknij pole poniżej, żeby je wstawić.",
        "Text loaded. Now select the spots where your clients' details should go (e.g. dotted lines “……”) and click a field below to insert it.",
      ),
    );
  }

  return (
    <div className="st-form st-tpl-form">
      <label htmlFor="t-f">{t("Wczytaj z pliku Word (.docx) albo .txt – albo wklej treść niżej", "Load from a Word (.docx) or .txt file – or paste the text below")}</label>
      <input id="t-f" type="file" accept=".docx,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} />
      <label htmlFor="t-b">{t("Treść umowy", "Contract text")}</label>
      <textarea id="t-b" ref={area} className="st-tpl-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder={t("Wklej tu swoją umowę…", "Paste your contract here…")} />
      <p className="hint-inline" style={{ margin: "8px 0 6px" }}>
        {t("Kliknij pole, a wstawi się w miejscu kursora. Lenslie podstawi za nie dane pary przy każdej umowie:", "Click a field to insert it at the cursor. Lenslie fills in your clients' details in every contract:")}
      </p>
      <div className="st-ph">
        {PLACEHOLDERS.map((p) => (
          <button type="button" key={p.key} onClick={() => insert(p.key)} title={`{{${p.key}}}`}>
            {en ? p.en : p.label}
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
            if (!d.ok) return setErr(d.error ?? t("Nie udało się zapisać.", "Couldn't save."));
            onDone();
            router.refresh();
          }}
        >
          {busy ? t("Chwila…", "One moment…") : tpl ? t("Zapisz zmiany", "Save changes") : t("Zapisz umowę", "Save contract")}
        </button>
        <button type="button" className="st-text" onClick={onDone}>
          {t("Anuluj", "Cancel")}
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
  const { lang, en, t: tt } = useT();
  return (
    <div className="st-card" style={{ maxWidth: 860, marginTop: 18 }}>
      <h2>{tt("Twoje umowy", "Your contracts")}</h2>
      <p className="hint-inline" style={{ marginTop: 0 }}>
        {tt(
          "Dodaj swoje umowy – osobno na zdjęcia, na film oraz na film i zdjęcia. Przy kliencie Lenslie samo wybierze umowę pasującą do usługi. Gdzie nie dodasz swojej, użyje szablonu Lenslie. Umowę możesz w każdej chwili podmienić – wysłane i podpisane się nie zmienią.",
          "Add your own contracts – separately for photos, video, and photos and video. Lenslie picks the one that matches the service for each client. Where you don't add your own, it uses the Lenslie template. You can replace a contract any time – ones already sent or signed won't change.",
        )}
      </p>
      <div className="st-tpl-list">
        {SERVICES.map((sv) => {
          const t = templates.find((x) => x.service === sv.id);
          return editing === sv.id ? (
            <div key={sv.id}>
              <div className="st-tpl-row">
                <span>
                  <b>
                    {tt("Umowa:", "Contract:")} {serviceLabel(sv.id, lang).toLowerCase()}
                  </b>
                </span>
              </div>
              <TemplateForm tpl={t} service={sv.id} onDone={() => setEditing(null)} />
            </div>
          ) : (
            <div className="st-tpl-row" key={sv.id}>
              <span>
                <b>
                  {tt("Umowa:", "Contract:")} {serviceLabel(sv.id, lang).toLowerCase()}
                </b>
                <small>
                  {t
                    ? `${tt("Twoja umowa · zmieniona", "Your contract · updated")} ${new Date(t.updatedAt).toLocaleDateString(en ? "en-GB" : "pl-PL", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Warsaw" })}`
                    : tt("Szablon Lenslie", "Lenslie template")}
                </small>
              </span>
              <span className="st-tpl-acts">
                {t ? (
                  <>
                    <button type="button" className="st-text" onClick={() => setEditing(sv.id)}>
                      {tt("Edytuj / podmień", "Edit / replace")}
                    </button>
                    <button
                      type="button"
                      className="st-del"
                      onClick={async () => {
                        const what = serviceLabel(sv.id, lang).toLowerCase();
                        if (!confirm(en ? `Delete your ${what} contract? You'll go back to the Lenslie template. Contracts already sent won't change.` : `Usunąć Twoją umowę na: ${what}? Wrócisz do szablonu Lenslie. Umowy już wysłane się nie zmienią.`)) return;
                        await post({ action: "template-delete", templateId: t.id });
                        router.refresh();
                      }}
                    >
                      {tt("Usuń", "Delete")}
                    </button>
                  </>
                ) : (
                  <button type="button" className="st-btn ghost st-btn-sm" onClick={() => setEditing(sv.id)}>
                    {tt("+ Dodaj swoją", "+ Add your own")}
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
