import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { r2, BUCKET, galleryPrefix } from "@/lib/r2";
import { listObjects } from "@/lib/photos";

// Proporcje zdjęć galerii (szerokość / wysokość) – do równej mozaiki u klienta.
// Liczone raz z nagłówka JPEG wersji internetowej i zapisywane w galleries/<id>/dims.json.
type Dims = Record<string, number>;
const key = (id: string) => `${galleryPrefix(id)}dims.json`;

function jpegRatio(b: Uint8Array): number | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = (b[i + 2] << 8) | b[i + 3];
    // SOF0–SOF15 bez DHT/JPG/DAC
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      const h = (b[i + 5] << 8) | b[i + 6];
      const w = (b[i + 7] << 8) | b[i + 8];
      return h > 0 && w > 0 ? w / h : null;
    }
    i += 2 + len;
  }
  return null;
}

async function head(k: string, bytes: number) {
  const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: k, Range: `bytes=0-${bytes - 1}` }));
  return new Uint8Array(await r.Body!.transformToByteArray());
}

async function ratioOf(k: string) {
  try {
    return jpegRatio(await head(k, 8192)) ?? jpegRatio(await head(k, 196608));
  } catch {
    return null;
  }
}

export async function galleryDims(id: string, max = 1500): Promise<{ dims: Dims; more: boolean }> {
  let dims: Dims = {};
  try {
    const r = await r2.send(new GetObjectCommand({ Bucket: BUCKET, Key: key(id) }));
    dims = JSON.parse((await r.Body?.transformToString()) ?? "{}");
  } catch {
    /* jeszcze nie ma */
  }
  const prefix = `${galleryPrefix(id)}web/`;
  const objs = await listObjects(prefix);
  const names = objs.map((o) => ({ k: o.key, n: o.key.slice(prefix.length).replace(/\.[^.]+$/, "") }));
  const missing = names.filter((x) => !(x.n in dims));
  const todo = missing.slice(0, max);
  for (let i = 0; i < todo.length; i += 40) {
    const part = todo.slice(i, i + 40);
    const got = await Promise.all(part.map((x) => ratioOf(x.k)));
    part.forEach((x, j) => {
      if (got[j]) dims[x.n] = Math.round(got[j]! * 1000) / 1000;
    });
  }
  // usunięte zdjęcia wypadają z pliku
  const live = new Set(names.map((x) => x.n));
  for (const n of Object.keys(dims)) if (!live.has(n)) delete dims[n];
  if (todo.length) await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: key(id), Body: JSON.stringify(dims), ContentType: "application/json" })).catch(() => undefined);
  return { dims, more: missing.length > todo.length };
}
