import { createHash, randomBytes } from "crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET, galleryPrefix } from "@/lib/r2";
import type { AlbumProject } from "@/lib/album-layout";

// Projekt albumu do akceptacji przez klienta: prywatny link, uwagi do rozkładówek, akceptacja przed drukiem
export type ProofComment = { spreadId: string; page: string; text: string; at: string };
export type AlbumProof = {
  token: string;
  status: "sent" | "approved" | "changes";
  version: string; // odcisk projektu w chwili wysłania – po zmianach w projekcie link pokazuje nową wersję
  sentAt?: string;
  sentTo?: string;
  decidedAt?: string;
  clientName?: string;
  note?: string; // ogólna uwaga klienta
  comments: ProofComment[];
  createdAt: string;
};

const key = (id: string) => `${galleryPrefix(id)}album-proof.json`;
const tokenKey = (t: string) => `album-proofs/${t}.json`;

async function getJ<T>(k: string): Promise<T | null> {
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: k }));
    return JSON.parse((await r.Body?.transformToString()) ?? "null") as T;
  } catch {
    return null;
  }
}
const putJ = (k: string, v: unknown) => r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: k, Body: JSON.stringify(v), ContentType: "application/json" }));

export const projectVersion = (p: AlbumProject | null) => createHash("sha256").update(JSON.stringify(p?.spreads ?? [])).digest("hex").slice(0, 16);
export const getProof = (id: string) => getJ<AlbumProof>(key(id));
export const saveProof = (id: string, p: AlbumProof) => putJ(key(id), p);
export async function ensureProof(id: string, project: AlbumProject | null) {
  const cur = await getProof(id);
  if (cur) return cur;
  const p: AlbumProof = { token: randomBytes(18).toString("base64url"), status: "sent", version: projectVersion(project), comments: [], createdAt: new Date().toISOString() };
  await saveProof(id, p);
  await putJ(tokenKey(p.token), { id });
  return p;
}
export async function galleryByProofToken(t: string) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(t)) return null;
  return (await getJ<{ id: string }>(tokenKey(t)))?.id ?? null;
}
