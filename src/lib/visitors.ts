import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET, galleryPrefix } from "@/lib/r2";

// E-maile osób oglądających galerię (zebrane za ich zgodą; administratorem danych jest fotograf)
export type Visitor = { email: string; name?: string; consent: boolean; via: "client" | "guest"; at: string };

const key = (id: string) => `${galleryPrefix(id)}visitors.json`;

export async function listVisitors(id: string): Promise<Visitor[]> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(id) }));
    const v = JSON.parse((await r.Body?.transformToString()) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export async function addVisitor(id: string, v: Visitor) {
  const list = await listVisitors(id);
  const i = list.findIndex((x) => x.email === v.email);
  // ten sam adres: zostawiamy jeden wpis, zgoda „tak” wygrywa z wcześniejszym „nie”
  if (i >= 0) list[i] = { ...list[i], name: v.name || list[i].name, consent: list[i].consent || v.consent, at: v.at };
  else list.push(v);
  const out = list.slice(-3000);
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key(id), Body: JSON.stringify(out), ContentType: "application/json" }));
}
