import { listObjects } from "@/lib/photos";
import { putEmpty } from "@/lib/r2-light";
import { readJson, writeJson } from "@/lib/studio";
import { isAdminEmail } from "@/lib/supabase/admin";
import { AI_FREE_MONTHLY } from "@/lib/assistant";

// Licznik pytań do asystenta w bieżącym miesiącu i dokupione pakiety
export const aiMonth = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" }).slice(0, 7);
const packsKey = (uid: string) => `profiles/${uid}/ai-packs.json`;

export async function aiQuota(uid: string, email?: string | null) {
  const month = aiMonth();
  const [used, packs] = await Promise.all([
    listObjects(`assistant/m/${month}/${uid}/`).then((l) => l.length).catch(() => 0),
    readJson<{ month: string; extra: number }>(packsKey(uid)),
  ]);
  const extra = packs?.month === month ? packs.extra : 0;
  const unlimited = isAdminEmail(email);
  return { month, used, limit: AI_FREE_MONTHLY + extra, left: unlimited ? Infinity : Math.max(0, AI_FREE_MONTHLY + extra - used), unlimited };
}
export const aiCount = (uid: string) => putEmpty(`assistant/m/${aiMonth()}/${uid}/${Date.now()}`);
export async function aiAddPack(uid: string, n: number) {
  const month = aiMonth();
  const cur = await readJson<{ month: string; extra: number }>(packsKey(uid));
  await writeJson(packsKey(uid), { month, extra: (cur?.month === month ? cur.extra : 0) + n });
}
