import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, getSettings, listClientSummaries, dayJobsOf } from "@/lib/studio";
import ClientEditor, { EMPTY, EMPTY_EN } from "../ClientEditor";
import { studioLangFor } from "@/lib/studio-lang";
import { studioT } from "@/lib/studio-kinds";

export const dynamic = "force-dynamic";

export default async function NowyKlient({ searchParams }: { searchParams: Promise<{ istniejacy?: string }> }) {
  const imported = (await searchParams).istniejacy === "1";
  const { user } = await getUser();
  if (!user || !studioAllowed(user)) notFound();
  const [settings, clients] = await Promise.all([getSettings(user.id), listClientSummaries(user.id)]);
  const L = await studioLangFor(user.email);
  const t = studioT(L);
  const en = L === "en";
  return (
    <div className="app-main" style={{ maxWidth: 1240, margin: "0 auto" }}>
      <div className="app-head">
        <div>
          <Link href="/panel/studio" className="link-quiet back-link">
            {t("← Klienci", "← Clients")}
          </Link>
          <h1>{imported ? t("Klient z podpisaną umową", "Client with a signed contract") : t("Nowa umowa", "New contract")}</h1>
        </div>
      </div>
      {!imported && !settings?.seller?.name && (
        <p className="st-err" style={{ marginTop: 0 }}>
          {en ? (
            <>
              First fill in <Link href="/panel/studio?tab=ustawienia">your contract details</Link> – they appear in the contract as “Photographer”.
            </>
          ) : (
            <>
              Najpierw uzupełnij <Link href="/panel/studio?tab=ustawienia">swoje dane do umów</Link> – pojawią się w umowie jako „Fotograf”.
            </>
          )}
        </p>
      )}
      <ClientEditor initial={en ? EMPTY_EN : EMPTY} cur={settings?.cur ?? (en ? "EUR" : "PLN")} imported={imported} templates={(settings?.templates ?? []).map((t) => ({ id: t.id, name: t.name, service: t.service }))} dayJobs={dayJobsOf(clients)} dayLimit={settings?.dayLimit ?? 1} />
    </div>
  );
}
