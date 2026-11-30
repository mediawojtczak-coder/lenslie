import { adminClient } from "@/lib/supabase/admin";

// Jednorazowe powiadomienie w panelu fotografa (np. prezent od Lenslie) – w user_metadata.notice, znika po zamknięciu
export type PanelNotice = { title: string; text: string; at: string };

export async function setPanelNotice(uid: string, notice: PanelNotice | null) {
  const db = adminClient();
  if (!db) return false;
  const { data } = await db.auth.admin.getUserById(uid);
  if (!data?.user) return false;
  const meta = { ...(data.user.user_metadata ?? {}), notice };
  const { error } = await db.auth.admin.updateUserById(uid, { user_metadata: meta });
  return !error;
}

export function readPanelNotice(meta: unknown): PanelNotice | null {
  const n = (meta as { notice?: PanelNotice | null } | undefined)?.notice;
  return n && typeof n.title === "string" && typeof n.text === "string" ? n : null;
}
