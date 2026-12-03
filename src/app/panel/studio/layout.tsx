import { getUser } from "@/lib/supabase/server";
import { studioAllowed } from "@/lib/studio";
import { getLock, isUnlocked } from "@/lib/studio-lock";
import StudioLock from "./StudioLock";
import StudioJoin from "./StudioJoin";
import { getSeats, usedSeats, STUDIO_SEATS, markSeen } from "@/lib/studio-seats";
import { studioLangFor } from "@/lib/studio-lang";
import { StudioLangProvider } from "@/components/StudioLangProvider";

export const dynamic = "force-dynamic";

// Każda strona Studio wymaga ustawionego i podanego PIN-u / kodu z Google Authenticator
export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getUser();
  if (!user) return null;
  const lang = await studioLangFor(user.email);
  const wrap = (x: React.ReactNode) => <StudioLangProvider lang={lang}>{x}</StudioLangProvider>;
  if (!studioAllowed(user)) {
    const s = await getSeats();
    return wrap(<StudioJoin left={Math.max(0, STUDIO_SEATS - usedSeats(s))} total={STUDIO_SEATS} waiting={s.waitlist.some((x) => x.uid === user.id)} />);
  }
  await markSeen(user.id).catch(() => undefined);
  const lock = await getLock(user.id);
  if (!lock.type) return wrap(<StudioLock mode="setup" />);
  if (!(await isUnlocked(user.id))) return wrap(<StudioLock mode="unlock" type={lock.type} />);
  return wrap(children);
}
