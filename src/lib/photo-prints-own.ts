import { GetObjectCommand } from "@aws-sdk/client-s3";
import { inboxGallery } from "@/lib/inbox";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { r2, BUCKET, galleryPrefix, baseName } from "@/lib/r2";
import { listKeys } from "@/lib/photos";
import { spend } from "@/lib/wallet";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { getOwnerContact } from "@/lib/profiles";
import { pushAdmins } from "@/lib/admin-push";
import { getPhotoPrintOrder, savePhotoPrintOrder, zl, PAPER_LABEL, PHOTO_PRINT_SIZE, type PhotoPrintOrder } from "@/lib/photo-prints";

// Pliki zamówienia (oryginały, w nazwie liczba sztuk) – linki ważne 2 godziny
export async function orderFiles(o: PhotoPrintOrder) {
  const prefix = galleryPrefix(o.galleryId);
  const [orig, web] = await Promise.all([listKeys(`${prefix}original/`), listKeys(`${prefix}web/`)]);
  const byName = new Map<string, string>();
  for (const k of web) byName.set(baseName(k.slice(`${prefix}web/`.length)), k);
  for (const k of orig) byName.set(baseName(k.slice(`${prefix}original/`.length)), k);
  return Promise.all(
    o.items
      .filter((i) => byName.has(i.name))
      .map(async (i, n) => {
        const key = byName.get(i.name)!;
        const ext = key.slice(key.lastIndexOf(".")) || ".jpg";
        return {
          name: `${String(n + 1).padStart(3, "0")}_${i.qty}szt_${i.name}${ext}`,
          url: await getSignedUrl(r2, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: 7200 }),
        };
      }),
  );
}

const panelUrl = (o: PhotoPrintOrder) => `${siteUrl()}/panel/galeria/${o.galleryId}?tab=odbitki`;

// Nowe zamówienie klienta u fotografa: prowizja z salda; jeśli brakuje środków – fotograf płaci ją, żeby zobaczyć zamówienie
export async function ownOrderPlaced(o: PhotoPrintOrder, payInfo: string) {
  const feeGr = Math.round((o.fee ?? 0) * 100);
  const ok = feeGr <= 0 || (await spend(o.uid, feeGr, `Prowizja 10% – odbitki sprzedane w galerii „${o.title}”`, o.id));
  o.feePaid = ok;
  o.status = ok ? "new" : "fee_due";
  await savePhotoPrintOrder(o);

  await sendEmail({
    to: o.email,
    subject: `Zamówienie odbitek przyjęte – ${o.count} szt.`,
    html: emailLayout(
      "Dziękujemy za zamówienie odbitek",
      [
        `${o.count} odbitek ${PHOTO_PRINT_SIZE}, papier ${PAPER_LABEL[o.paper]} – galeria „${o.title}”.`,
        `Do zapłaty fotografowi: ${zl(o.price)} (dostawa: ${o.method?.name ?? "—"}${o.method?.price ? `, ${zl(o.method.price)}` : ""}).`,
        payInfo ? `Jak zapłacić: ${payInfo}` : "Fotograf odezwie się do Ciebie w sprawie płatności i odbioru.",
      ],
      { label: "Wróć do galerii", url: `${siteUrl()}/galeria/${o.galleryId}` },
    ),
  }).catch(() => undefined);

  if (ok) await ownUnlockedMail(o);
  else {
    const owner = await getOwnerContact(o.galleryId).catch(() => null);
    if (owner)
      await sendEmail({
        to: owner.email,
        subject: `Nowe zamówienie odbitek: ${o.count} szt., ${zl(o.price)} – opłać prowizję`,
        html: emailLayout(
          "Klient zamówił u Ciebie odbitki",
          [
            `W galerii „${o.title}” klient zamówił ${o.count} odbitek ${PHOTO_PRINT_SIZE} za ${zl(o.price)}.`,
            `Na saldzie Lenslie zabrakło na prowizję 10% (${zl(o.fee ?? 0)}). Opłać ją w panelu – od razu zobaczysz wybrane zdjęcia i dane klienta.`,
          ],
          { label: "Opłać prowizję i zobacz zamówienie", url: panelUrl(o) },
        ),
      }).catch(() => undefined);
  }
  await pushAdmins(`🖨️ Odbitki u fotografa: ${zl(o.price)}`, `${o.count} szt. – prowizja ${zl(o.fee ?? 0)}${ok ? " (z salda)" : " (do zapłaty)"}`, "/admin").catch(() => undefined);
}

// Prowizja opłacona (Przelewy24 albo saldo po doładowaniu): odblokowanie zamówienia
export async function ownFeePaid(orderId: string) {
  const o = await getPhotoPrintOrder(orderId);
  if (!o || o.seller !== "photographer" || o.feePaid) return;
  o.feePaid = true;
  o.status = "new";
  await savePhotoPrintOrder(o);
  await ownUnlockedMail(o);
}

async function ownUnlockedMail(o: PhotoPrintOrder) {
  await inboxGallery(o.galleryId, { kind: "prints", title: `Zamówienie odbitek: ${o.count} szt. – ${o.title}`, text: o.shipping?.name, url: `/panel/galeria/${o.galleryId}?tab=odbitki` });
  const owner = await getOwnerContact(o.galleryId).catch(() => null);
  if (!owner) return;
  await sendEmail({
    to: owner.email,
    subject: `Zamówienie odbitek: ${o.count} szt., ${zl(o.price)} – ${o.shipping.name}`,
    html: emailLayout(
      "Klient zamówił u Ciebie odbitki",
      [
        `Galeria „${o.title}”: ${o.count} odbitek ${PHOTO_PRINT_SIZE}, papier ${PAPER_LABEL[o.paper]}, ${o.items.length} zdjęć.`,
        `Klient: ${o.shipping.name}, ${o.shipping.phone}, ${o.email}.`,
        `Dostawa: ${o.method?.name ?? "—"}${o.address ? ` – ${o.address}` : ""}.`,
        `Klient zapłaci Tobie ${zl(o.price)}. Prowizja Lenslie (${zl(o.fee ?? 0)}) jest już opłacona.`,
        "Listę zdjęć i pliki do druku (ZIP z oryginałami) znajdziesz w panelu galerii, w zakładce „Odbitki 10×15”.",
      ],
      { label: "Zobacz zamówienie", url: panelUrl(o) },
    ),
  }).catch(() => undefined);
}
