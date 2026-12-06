import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { studioAllowed } from "@/lib/studio";
import { isUnlocked } from "@/lib/studio-lock";
import { getPro } from "@/lib/leads";

// Fotograf ze Studio (odblokowanym PIN-em) – do akcji w Poleceniach
export async function leadsUser(needEnabled = true) {
  const { user } = await getUser();
  if (!user) return { err: NextResponse.json({ error: "Zaloguj się ponownie." }, { status: 401 }) } as const;
  if (!studioAllowed(user)) return { err: NextResponse.json({ error: "Polecenia są częścią Lenslie Studio." }, { status: 403 }) } as const;
  if (!(await isUnlocked(user.id))) return { err: NextResponse.json({ error: "Odblokuj Studio PIN-em i spróbuj ponownie." }, { status: 423 }) } as const;
  const pro = await getPro(user.id);
  if (needEnabled && !pro?.enabled) return { err: NextResponse.json({ error: "Najpierw włącz Polecenia." }, { status: 400 }) } as const;
  return { user, pro } as const;
}
