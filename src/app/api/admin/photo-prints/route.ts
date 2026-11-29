import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/supabase/admin";
import { orderFiles } from "@/lib/photo-prints-own";
import { getPhotoPrintOrder, savePhotoPrintOrder, PHOTO_PRINT_SIZE } from "@/lib/photo-prints";
import { sendEmail, emailLayout } from "@/lib/email";

export const runtime = "nodejs";

async function admin() {
  const { user } = await getUser();
  return user && isAdminEmail(user.email) ? user : null;
}

// Administrator: pliki do wywołania (oryginały; w nazwie liczba sztuk) – ZIP składa przeglądarka
export async function GET(req: Request) {
  if (!(await admin())) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const o = await getPhotoPrintOrder(new URL(req.url).searchParams.get("id") ?? "");
  if (!o) return NextResponse.json({ error: "Nie znaleziono zamówienia." }, { status: 404 });
  const files = await orderFiles(o);
  return NextResponse.json({ id: o.id, paper: o.paper, files });
}

// Administrator: status zamówienia (zamówione w drukarni / wysłane z numerem przesyłki)
export async function POST(req: Request) {
  if (!(await admin())) return NextResponse.json({ error: "Brak dostępu." }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const o = await getPhotoPrintOrder(String(form?.get("id") ?? ""));
  const status = String(form?.get("status") ?? "");
  if (o && o.status !== "draft" && (status === "ordered" || status === "sent" || status === "paid")) {
    const tracking = String(form?.get("tracking") ?? "").trim().slice(0, 40);
    const wasSent = o.status === "sent";
    o.status = status;
    if (tracking) o.tracking = tracking;
    await savePhotoPrintOrder(o);
    if (status === "sent" && !wasSent) {
      const track = o.tracking ? `https://inpost.pl/sledzenie-przesylek?number=${encodeURIComponent(o.tracking)}` : "";
      await sendEmail({
        to: o.email,
        subject: `Odbitki z galerii „${o.title}” są w drodze`,
        html: emailLayout(
          "Twoje odbitki są w drodze",
          [
            `${o.count} odbitek ${PHOTO_PRINT_SIZE} z galerii „${o.title}” wysłaliśmy InPostem do paczkomatu ${o.shipping.locker}.`,
            o.tracking ? `Numer przesyłki: ${o.tracking}. Kod odbioru przyjdzie SMS-em na numer ${o.shipping.phone}.` : `Kod odbioru przyjdzie SMS-em na numer ${o.shipping.phone}.`,
          ],
          track ? { label: "Śledź przesyłkę", url: track } : undefined,
        ),
      }).catch(() => undefined);
    }
  }
  return NextResponse.redirect(new URL("/admin#odbitki", req.url), 303);
}
