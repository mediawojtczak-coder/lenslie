import { sendEmail, emailLayout, siteUrl } from "@/lib/email";
import { inboxGallery } from "@/lib/inbox";
import { getGalleryBrand } from "@/lib/profiles";
import { getOwnerContact } from "@/lib/profiles";
import { money } from "@/lib/lang";
import { fmtCur, type Cur } from "@/lib/foreign-prices";
import type { Payout, SaleOrder } from "@/lib/sales";

type L = "pl" | "en";
export const cash = (n: number, lang: L, cur?: Cur | null) => (cur ? fmtCur(n, cur) : money(n, lang, n % 1 !== 0));

// Instrukcja płatności – w mailu do klienta i w galerii
export function paymentLines(o: SaleOrder, payout: Payout | null, title: string, lang: L): string[] {
  if (o.total <= 0) return [];
  const en = lang === "en";
  const lines = [en ? `Amount: ${cash(o.total, lang, o.cur)}` : `Kwota: ${cash(o.total, lang, o.cur)}`];
  // Galeria angielska z płatnością kartą – bez danych do przelewu
  if (o.cur) return [...lines, "Pay by card, Apple Pay or Google Pay in the gallery – your photos unlock right after payment."];
  if (payout?.account) {
    lines.push(
      en ? `Bank transfer to: ${payout.holder}, account ${payout.account}` : `Przelew na konto: ${payout.holder}, ${payout.account}`,
      ...(payout.swift ? [`SWIFT/BIC: ${payout.swift}`] : []),
      en ? `Payment reference: ${transferTitle(o, title)}` : `Tytuł przelewu: ${transferTitle(o, title)}`,
    );
  }
  if (payout?.paypal) lines.push(`PayPal: ${payout.paypal}`);
  if (payout?.blik) lines.push(en ? `BLIK to phone number: ${payout.blik}` : `BLIK na numer telefonu: ${payout.blik}`);
  if (!payout) lines.push(en ? "Your photographer will send you the payment details." : "Fotograf prześle Ci dane do wpłaty.");
  return lines;
}

export const transferTitle = (o: SaleOrder, title: string) => `${title.slice(0, 60)} ${o.ref}`;

export async function mailOrderPlaced(galleryId: string, title: string, o: SaleOrder, payout: Payout | null, galleryLang: L) {
  await inboxGallery(galleryId, {
    kind: "order",
    title: `Nowe zamówienie zdjęć: ${o.clientName} – ${title}`,
    text: `${o.photos.length} zdjęć${o.total > 0 ? ` · ${cash(o.total, "pl", o.cur)}` : ""}`,
    en: { title: `New photo order: ${o.clientName} – ${title}`, text: `${o.photos.length} ${o.photos.length === 1 ? "photo" : "photos"}${o.total > 0 ? ` · ${cash(o.total, "en", o.cur)}` : ""}` },
    url: `/panel/galeria/${galleryId}?tab=sprzedaz`,
  });
  // Do fotografa – w jego języku
  const owner = await getOwnerContact(galleryId).catch(() => null);
  if (owner) {
    const en = owner.lang === "en";
    const summary = en
      ? `${o.clientName} ordered ${o.photos.length} photos from “${title}”: ${o.included} included in the package, ${o.extra} extra.`
      : `${o.clientName} zamówił(a) ${o.photos.length} zdjęć z galerii „${title}”: ${Math.min(o.photos.length, o.included)} w pakiecie, ${o.extra} dodatkowych.`;
    await sendEmail({
      to: owner.email,
      subject: en
        ? `New order: ${o.clientName} – ${o.total > 0 ? cash(o.total, "en", o.cur) : "no extra payment"}`
        : `Nowe zamówienie: ${o.clientName} – ${o.total > 0 ? cash(o.total, "pl", o.cur) : "bez dopłaty"}`,
      html: emailLayout(
        en ? "New photo order" : "Nowe zamówienie zdjęć",
        [
          summary,
          ...(o.packagePrice || o.prepaid
            ? [
                en
                  ? `${o.packagePrice ? `Package: ${cash(o.packagePrice, "en", o.cur)}. ` : ""}Extra photos: ${cash(o.extra * o.extraPrice, "en", o.cur)}.${o.prepaid ? ` Already paid: ${cash(o.prepaid, "en", o.cur)}.` : ""}`
                  : `${o.packagePrice ? `Pakiet: ${cash(o.packagePrice, "pl", o.cur)}. ` : ""}Dodatkowe zdjęcia: ${cash(o.extra * o.extraPrice, "pl", o.cur)}.${o.prepaid ? ` Wpłacono wcześniej: ${cash(o.prepaid, "pl", o.cur)}.` : ""}`,
              ]
            : []),
          o.total > 0
            ? en
              ? o.cur
                ? `To pay: ${cash(o.total, "en", o.cur)} (order ${o.ref}). Your client pays by card in the gallery – the photos unlock automatically and the money goes to your Stripe account.`
                : `To pay: ${cash(o.total, "en")} (order ${o.ref}). When the money arrives, mark the order as paid and share the photos.`
              : o.cur
                ? `Do zapłaty: ${cash(o.total, "pl", o.cur)} (zamówienie ${o.ref}). Klient płaci kartą w galerii – zdjęcia odblokują się same, a pieniądze trafią na Twoje konto Stripe.`
                : `Do zapłaty: ${cash(o.total, "pl")} (zamówienie ${o.ref}). Gdy pieniądze dotrą, oznacz zamówienie jako opłacone i udostępnij zdjęcia.`
            : en
              ? "No extra payment is needed – you can share the photos right away."
              : "Bez dopłaty – możesz od razu udostępnić zdjęcia.",
          ...(o.note ? [`${en ? "Message" : "Wiadomość"}: ${o.note}`] : []),
        ],
        { label: en ? "See the order" : "Zobacz zamówienie", url: `${siteUrl()}/panel/galeria/${galleryId}?tab=wybory` },
        owner.lang,
      ),
    }).catch(() => undefined);
  }

  // Do klienta – w języku galerii
  if (o.clientEmail) {
    const en = galleryLang === "en";
    await sendEmail({
      to: o.clientEmail,
      subject: en ? `Your order – ${title}` : `Twoje zamówienie – ${title}`,
      html: emailLayout(
        en ? "Thank you for your order" : "Dziękujemy za zamówienie",
        [
          en ? `You chose ${o.photos.length} photos from “${title}”.` : `Wybrane zdjęcia z galerii „${title}”: ${o.photos.length}.`,
          ...(o.total > 0
            ? [
                en ? "Please pay for the extra photos:" : "Prosimy o dopłatę za dodatkowe zdjęcia:",
                ...paymentLines(o, payout, title, galleryLang),
                ...(o.cur
                  ? []
                  : [
                      en
                        ? "Once your photographer confirms the payment, you will be able to download your photos without the watermark."
                        : "Gdy fotograf potwierdzi wpłatę, pobierzesz swoje zdjęcia bez znaku wodnego.",
                    ]),
              ]
            : [
                en
                  ? "Your photographer will prepare the photos – we will email you when they are ready to download."
                  : "Fotograf przygotuje zdjęcia – napiszemy do Ciebie, gdy będą gotowe do pobrania.",
              ]),
        ],
        { label: en ? "Open the gallery" : "Otwórz galerię", url: `${siteUrl()}/galeria/${galleryId}/moje/${o.selection}` },
        galleryLang,
      ),
    }).catch(() => undefined);
  }
}

export async function mailDelivered(galleryId: string, title: string, o: SaleOrder, galleryLang: L) {
  if (!o.clientEmail) return;
  const en = galleryLang === "en";
  await sendEmail({
    to: o.clientEmail,
    subject: en ? `Your photos are ready – ${title}` : `Twoje zdjęcia są gotowe – ${title}`,
    html: emailLayout(
      en ? "Your photos are ready" : "Twoje zdjęcia są gotowe",
      [
        en
          ? `Your ${o.photos.length} photos from “${title}” are ready. Open the gallery to download them in full resolution, without the watermark.`
          : `Twoje zdjęcia z galerii „${title}” (${o.photos.length}) są gotowe. Otwórz galerię, aby pobrać je w pełnej rozdzielczości, bez znaku wodnego.`,
        ...(o.bonus?.length
          ? [
              en
                ? `Your photographer has also added ${o.bonus.length} extra ${o.bonus.length === 1 ? "photo" : "photos"} as a gift – free of charge. Look for “A gift from your photographer” in the gallery.`
                : `Fotograf dorzucił też ${o.bonus.length} ${plPhotos(o.bonus.length)} gratis – w galerii mają oznaczenie „Gratis od fotografa”.`,
            ]
          : []),
      ],
      { label: en ? "Download my photos" : "Pobierz moje zdjęcia", url: `${siteUrl()}/galeria/${galleryId}/moje/${o.selection}` },
      galleryLang,
    ),
  }).catch(() => undefined);
}

// Fotograf zapisał wpłatę (częściową albo całość) – potwierdzenie dla klienta
export async function mailPaymentNoted(galleryId: string, title: string, o: SaleOrder, galleryLang: L) {
  if (!o.clientEmail || o.total <= 0) return;
  const en = galleryLang === "en";
  const lang = en ? "en" : "pl";
  const paid = Math.min(o.paidAmount ?? o.total, o.total);
  const left = Math.max(0, Math.round((o.total - paid) * 100) / 100);
  const brand = await getGalleryBrand(galleryId).catch(() => null);
  await sendEmail({
    to: o.clientEmail,
    fromName: brand?.studioName ? `${brand.studioName}${en ? " via Lenslie" : " przez Lenslie"}` : null,
    subject: left > 0 ? (en ? `Payment received – ${title}` : `Wpłata zaksięgowana – ${title}`) : en ? `Order paid – ${title}` : `Zamówienie opłacone – ${title}`,
    html: emailLayout(
      left > 0 ? (en ? "Thank you for your payment" : "Dziękujemy za wpłatę") : en ? "Your order is paid" : "Zamówienie opłacone",
      [
        en
          ? `Your photographer has recorded ${cash(paid, lang, o.cur)} paid for order ${o.ref} (“${title}”).`
          : `Fotograf zapisał wpłatę ${cash(paid, lang, o.cur)} za zamówienie ${o.ref} (galeria „${title}”).`,
        left > 0
          ? en
            ? `Left to pay: ${cash(left, lang, o.cur)}.`
            : `Zostało do zapłaty: ${cash(left, lang, o.cur)}.`
          : en
            ? "The whole amount is paid – your photographer will share the photos without the watermark soon."
            : "Całość jest opłacona – fotograf wkrótce udostępni zdjęcia bez znaku wodnego.",
      ],
      { label: en ? "Open the gallery" : "Otwórz galerię", url: `${siteUrl()}/galeria/${galleryId}` },
      lang,
    ),
  });
}

// Fotograf dorzucił zdjęcia gratis – wiadomość dla klienta
export async function mailBonus(galleryId: string, title: string, o: SaleOrder, count: number, galleryLang: L) {
  if (!o.clientEmail || count <= 0) return;
  const en = galleryLang === "en";
  const brand = await getGalleryBrand(galleryId).catch(() => null);
  const who = brand?.studioName || (en ? "Your photographer" : "Twój fotograf");
  await sendEmail({
    to: o.clientEmail,
    fromName: brand?.studioName ? `${brand.studioName}${en ? " via Lenslie" : " przez Lenslie"}` : null,
    subject: en ? `A little gift: ${count} extra ${count === 1 ? "photo" : "photos"} – ${title}` : `Mały prezent: ${count} ${plPhotos(count)} gratis – ${title}`,
    html: emailLayout(
      en ? "A little gift for you" : "Mały prezent dla Ciebie",
      [
        en
          ? `${who} has added ${count} extra ${count === 1 ? "photo" : "photos"} to your order from “${title}” – free of charge.`
          : `${who} ${brand?.studioName ? "dorzucił(a)" : "dorzucił"} do Twojego zamówienia z galerii „${title}” ${count} ${plPhotos(count)} gratis.`,
        en
          ? "You'll find them in the gallery, marked “A gift from your photographer”, ready to download in full resolution."
          : "Znajdziesz je w galerii z oznaczeniem „Gratis od fotografa” – gotowe do pobrania w pełnej rozdzielczości.",
      ],
      { label: en ? "Open the gallery" : "Otwórz galerię", url: `${siteUrl()}/galeria/${galleryId}/moje/${o.selection}` },
      galleryLang,
    ),
  }).catch(() => undefined);
}

function plPhotos(n: number) {
  const last = n % 10;
  const two = n % 100;
  if (n === 1) return "zdjęcie";
  if (last >= 2 && last <= 4 && !(two >= 12 && two <= 14)) return "zdjęcia";
  return "zdjęć";
}
