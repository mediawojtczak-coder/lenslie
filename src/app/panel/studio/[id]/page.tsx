import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser, createClient } from "@/lib/supabase/server";
import { studioAllowed, getClient, coupleName, zl, paidTotal, getSettings, listClientSummaries, dayJobsOf, surveyProgress, dateLabel } from "@/lib/studio";
import { studioLangFor } from "@/lib/studio-lang";
import { studioT } from "@/lib/studio-kinds";
import ClientEditor, { type EditorData } from "../ClientEditor";
import ClientActions from "./ClientActions";
import SurveyCard from "./SurveyCard";
import TasksCard from "./TasksCard";
import CrewCard from "./CrewCard";
import { defaultTasks, mediaOf, occasionFromKind } from "@/lib/studio-kinds";

export const dynamic = "force-dynamic";

const n = (v: number) => (v ? String(v).replace(".", ",") : "");

// Karta klienta w Lenslie Studio: status umowy, wpłaty, galeria, treść umowy
export default async function KlientStudio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) notFound();
  const c = await getClient(user.id, id);
  if (!c) notFound();
  const [settings, all] = await Promise.all([getSettings(user.id), listClientSummaries(user.id)]);
  const supabase = await createClient();
  const { data: galleries } = await supabase.from("galleries").select("id, title").order("created_at", { ascending: false }).limit(200);
  const paid = paidTotal(c);
  const L = await studioLangFor(user.email);
  const t = studioT(L);
  const plDate = (d: string) => dateLabel(d, L);
  const initial: EditorData = {
    id: c.id,
    nameA: c.nameA,
    nameB: c.nameB,
    email: c.email,
    phone: c.phone,
    kind: c.kind,
    time: c.time,
    templateId: c.templateId,
    occasion: c.occasion,
    service: c.service,
    date: c.date,
    place: c.place,
    hours: c.hours,
    price: n(c.price),
    deposit: n(c.deposit),
    balanceDue: c.balanceDue,
    delivery: c.delivery,
    gallery: c.gallery,
    extras: c.extras,
    notes: c.notes,
    body: c.body,
    bodyEdited: c.bodyEdited,
  };

  return (
    <div className="app-main" style={{ maxWidth: 1240, margin: "0 auto" }}>
      <div className="app-head">
        <div>
          <Link href="/panel/studio" className="link-quiet back-link">
            {t("← Klienci", "← Clients")}
          </Link>
          <h1>{coupleName(c, L)}</h1>
          <p className="hint-inline" style={{ margin: 0 }}>
            {c.kind} · {plDate(c.date)}
            {c.time ? `, ${c.time}` : ""}
            {c.place ? ` · ${c.place}` : ""}
          </p>
        </div>
      </div>

      <ClientActions
        id={c.id}
        status={c.status}
        sentAt={c.sentAt ?? null}
        signed={c.signed ? { at: c.signed.at, name: c.signed.name, portfolio: c.signed.portfolio, signature: c.signed.signature } : null}
        price={c.price}
        deposit={c.deposit}
        paid={paid}
        payments={c.payments}
        galleryId={c.galleryId ?? ""}
        galleryMailedAt={c.galleryMailedAt ?? null}
        external={c.external ? { signedOn: c.external.signedOn, hasFile: Boolean(c.external.file) } : null}
        galleries={(galleries ?? []) as { id: string; title: string }[]}
        hasEmail={Boolean(c.email)}
        summary={L === "en" ? `${zl(paid, c.cur)} of ${zl(c.price, c.cur)}` : `${zl(paid, c.cur)} z ${zl(c.price, c.cur)}`}
        cur={c.cur ?? "PLN"}
      />

      <div className="st-tiles" style={{ gridTemplateColumns: "1fr 1fr", alignItems: "start", marginTop: 18, marginBottom: 0 }}>
        <CrewCard
          id={c.id}
          team={(settings?.team ?? []).map((m) => ({ id: m.id, name: m.name, role: m.role, email: m.email, phone: m.phone }))}
          crew={c.crew ?? []}
          conflicts={Object.fromEntries(
            (settings?.team ?? []).map((m) => [m.id, all.filter((x) => x.id !== c.id && c.date && x.date === c.date && (x.crew ?? []).some((y) => y.memberId === m.id)).map((x) => coupleName(x, L))]),
          )}
        />
        <div>
        <TasksCard id={c.id} initial={c.tasks ?? []} defaults={defaultTasks(mediaOf(c), (c.occasion ?? occasionFromKind(c.kind)).startsWith("Ślub"), L)} />
        </div>
      </div>

      {c.status === "signed" && (
        <div style={{ marginTop: 18 }}>
          <SurveyCard id={c.id} survey={c.survey ?? null} canSend={Boolean(c.email)} pct={c.survey ? surveyProgress(c.survey.answers) : 0} />
        </div>
      )}

      <div style={{ marginTop: 22 }}>
        {c.status === "signed" && !c.external && (
          <p className="hint-inline" style={{ marginTop: 0 }}>
            {t(
              "Umowa jest podpisana, więc jej treści nie można już zmieniać. Para widzi ją pod swoim linkiem i może ją wydrukować.",
              "The contract is signed, so its text can't be changed. Your clients see it at their link and can print it.",
            )}
          </p>
        )}
        {c.status === "sent" && (
          <p className="hint-inline" style={{ marginTop: 0 }}>
            {t(
              "Umowa jest wysłana. Jeśli coś poprawisz i zapiszesz, para zobaczy nową wersję pod tym samym linkiem.",
              "The contract has been sent. If you change and save something, your clients will see the new version at the same link.",
            )}
          </p>
        )}
        <ClientEditor initial={initial} cur={c.cur ?? "PLN"} locked={c.status === "signed" && !c.external} external={c.external ? { signedOn: c.external.signedOn, fileName: c.external.fileName } : null}
          templates={(settings?.templates ?? []).map((t) => ({ id: t.id, name: t.name, service: t.service }))}
          dayJobs={dayJobsOf(all)}
          dayLimit={settings?.dayLimit ?? 1}
        />
      </div>
    </div>
  );
}
