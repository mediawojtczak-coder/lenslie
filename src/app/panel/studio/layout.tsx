import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed } from "@/lib/studio";
import { getLock, isUnlocked } from "@/lib/studio-lock";
import StudioLock from "./StudioLock";

export const dynamic = "force-dynamic";

// Każda strona Studio wymaga ustawionego i podanego PIN-u / kodu z Google Authenticator
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getUser();
  if (!user || !studioAllowed(user.email)) notFound();
  const lock = await getLock(user.id);
  if (!lock.type) return <StudioLock mode="setup" />;
  if (!(await isUnlocked(user.id))) return <StudioLock mode="unlock" type={lock.type} />;
  return <>{children}</>;
}
