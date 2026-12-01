import Link from "next/link";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed, getSettings, listClientSummaries, dayJobsOf } from "@/lib/studio";
import ClientEditor, { EMPTY } from "../ClientEditor";

export const dynamic = "force-dynamic";

export default async function NowyKlient({ searchParams }: { searchParams: Promise<{ istniejacy?: string }> }) {
  const imported = (await searchParams).istniejacy === "1";
  const { user } = await getUser();
  if (!user || !studioAllowed(user.email)) notFound();
  const [settings, clients] = await Promise.all([getSettings(user.id), listClientSummaries(user.id)]);
  return (
    <div className="app-main" style={{ maxWidth: 1240, margin: "0 auto" }}>
      <div className="app-head">
        <div>
          <Link href="/panel/studio" className="link-quiet back-link">
            ← Klienci
          </Link>
          <h1>{imported ? "Klient z podpisaną umową" : "Nowa umowa"}</h1>
        </div>
      </div>
      {!imported && !settings?.seller?.name && (
        <p className="st-err" style={{ marginTop: 0 }}>
          Najpierw uzupełnij <Link href="/panel/studio?tab=ustawienia">swoje dane do umów</Link> – pojawią się w umowie jako „Fotograf”.
        </p>
      )}
      <ClientEditor initial={EMPTY} imported={imported} templates={(settings?.templates ?? []).map((t) => ({ id: t.id, name: t.name, service: t.service }))} dayJobs={dayJobsOf(clients)} dayLimit={settings?.dayLimit ?? 1} />
    </div>
  );
}
