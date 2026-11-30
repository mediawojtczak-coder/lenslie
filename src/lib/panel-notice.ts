import { adminClient } from "@/lib/supabase/admin";

// Jednorazowe powiadomienia w panelu fotografa (np. prezent od Lenslie) – w user_metadata.notices, każde znika po zamknięciu
export type PanelNotice = { title: string; text: string; at: string };

async function update(uid: string, fn: (list: PanelNotice[]) => PanelNotice[]) {
  const db = adminClient();
  if (!db) return false;
  const { data } = await db.auth.admin.getUserById(uid);
  if (!data?.user) return false;
  const meta = { ...(data.user.user_metadata ?? {}) } as Record<string, unknown>;
  const list = readPanelNotices(meta);
  delete meta.notice; // stary zapis (pojedyncze powiadomienie)
  meta.notices = fn(list);
  const { error } = await db.auth.admin.updateUserById(uid, { user_metadata: meta });
  return !error;
}

export const addPanelNotice = (uid: string, n: PanelNotice) => update(uid, (l) => [...l, n].slice(-5));
export const dismissPanelNotice = (uid: string, at: string) => update(uid, (l) => l.filter((n) => n.at !== at));

const ok = (n: unknown): n is PanelNotice =>
  Boolean(n && typeof (n as PanelNotice).title === "string" && typeof (n as PanelNotice).text === "string" && typeof (n as PanelNotice).at === "string");

export function readPanelNotices(meta: unknown): PanelNotice[] {
  const m = (meta ?? {}) as { notices?: unknown; notice?: unknown };
  const list = Array.isArray(m.notices) ? m.notices.filter(ok) : [];
  if (ok(m.notice)) list.unshift(m.notice);
  return list;
}
