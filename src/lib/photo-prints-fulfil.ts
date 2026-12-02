import { getPhotoPrintOrder, savePhotoPrintOrder, zl, PAPER_LABEL, PHOTO_PRINT_SIZE, PHOTO_PRINT_COMMISSION } from "@/lib/photo-prints";
import { inboxGallery } from "@/lib/inbox";
import { addEntries } from "@/lib/wallet";
import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { pushAdmins } from "@/lib/admin-push";
import { getOwnerContact } from "@/lib/profiles";

// Odbitki opłacone: zapis, powiadomienie administratora, potwierdzenie dla kupującego (i informacja dla fotografa)
export async function photoPrintPaid(orderId: string) {
  const o = await getPhotoPrintOrder(orderId);
  if (!o || o.status !== "draft") return;
  o.status = "paid";
  o.paidAt = new Date().toISOString();
  // zamówienie klienta: 10% wartości odbitek (bez wysyłki) na saldo fotografa w Lenslie
  if (o.by === "client") o.commission = Math.round((o.subtotal - o.discount) * PHOTO_PRINT_COMMISSION * 100) / 100;
  await savePhotoPrintOrder(o);
  if (o.commission && o.commission > 0) {
    await addEntries(o.uid, [
      { type: "bonus", amount: Math.round(o.commission * 100), description: `Prowizja 10% za odbitki zamówione przez klienta – „${o.title}”`, ref: o.id },
    ]).catch((e) => console.error("Prowizja odbitek:", e));
  }

  const who = o.by === "client" ? `klient galerii (${o.email})` : `fotograf (${o.email})`;
  const what = `${o.count} odbitek ${PHOTO_PRINT_SIZE}, papier ${PAPER_LABEL[o.paper]}, ${o.items.length} zdjęć – „${o.title}”`;
  const ship = `InPost do paczkomatu ${o.shipping.locker}: ${o.shipping.name}, tel. ${o.shipping.phone}, ${o.shipping.email}`;
  await pushAdmins(`🖨️ Odbitki: ${zl(o.price)}`, `${o.count} szt. – ${who}`, "/admin#odbitki").catch(() => undefined);
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  for (const to of admins) {
    await sendEmail({
      to,
      subject: `Zamówienie odbitek: ${o.count} szt., ${zl(o.price)} – ${o.email}`,
      html: emailLayout(
        "Nowe zamówienie odbitek",
        [
          `${what}.`,
          `Zamawia: ${who}. Zapłacono: ${zl(o.price)} (odbitki ${zl(o.subtotal - o.discount)}${o.discount ? `, w tym rabat 10%: −${zl(o.discount)}` : ""}, wysyłka ${zl(o.price - o.subtotal + o.discount)}).`,
          `Wysyłka ${ship}.`,
          "Pliki (oryginały, w nazwach liczba sztuk) pobierzesz jednym ZIP-em w panelu administratora.",
        ],
        { label: "Panel administratora – odbitki", url: `${siteUrl()}/admin#odbitki` },
      ),
    }).catch(() => undefined);
  }

  await sendEmail({
    to: o.email,
    subject: `Zamówienie odbitek przyjęte – ${o.count} szt.`,
    html: emailLayout(
      "Dziękujemy za zamówienie odbitek",
      [
        `${what}.`,
        `Zapłacono: ${zl(o.price)} razem z wysyłką.`,
        `Wyślemy je przez InPost do paczkomatu ${o.shipping.locker} (odbiorca: ${o.shipping.name}). Gdy paczka wyjdzie, dostaniesz e-mail z numerem przesyłki.`,
      ],
      o.by === "client" ? { label: "Wróć do galerii", url: `${siteUrl()}/galeria/${o.galleryId}` } : { label: "Otwórz galerię", url: `${siteUrl()}/panel/galeria/${o.galleryId}?tab=odbitki` },
    ),
  }).catch(() => undefined);

  if (o.by === "client") {
    await inboxGallery(o.galleryId, { kind: "prints", title: `Klient zamówił odbitki – ${o.title}`, text: `${o.count} szt.`, url: `/panel/galeria/${o.galleryId}?tab=odbitki` });
    const owner = await getOwnerContact(o.galleryId).catch(() => null);
    if (owner && owner.email.toLowerCase() !== o.email.toLowerCase()) {
      await sendEmail({
        to: owner.email,
        subject: `Klient zamówił odbitki z galerii „${o.title}”`,
        html: emailLayout(
          "Twój klient zamówił odbitki",
          [
            `Klient (${o.email}) zamówił ${o.count} odbitek ${PHOTO_PRINT_SIZE} z galerii „${o.title}”.`,
            o.commission ? `Na Twoje saldo w Lenslie dopisaliśmy prowizję 10%: ${zl(o.commission)}. Możesz nią zapłacić za kolejne galerie.` : "",
            "Druk i wysyłkę przygotuje Lenslie – nie musisz nic robić.",
          ].filter(Boolean),
          { label: "Otwórz galerię", url: `${siteUrl()}/panel/galeria/${o.galleryId}?tab=odbitki` },
        ),
      }).catch(() => undefined);
    }
  }
}
