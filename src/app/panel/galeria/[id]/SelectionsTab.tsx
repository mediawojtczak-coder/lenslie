import { getUser } from "@/lib/supabase/server";
import SelectionActions from "./SelectionActions";
import OrderActions from "./OrderActions";
import ReplaceEdited from "./ReplaceEdited";
import BonusPhotos from "./BonusPhotos";
import ClientLink from "./ClientLink";
import CopyNames from "./CopyNames";
import { getSentHistory, type SentVersion } from "@/lib/selections";
import { siteUrl } from "@/lib/email";
import { listSaleOrders, orderPaid, saleQuote, type SaleOrder } from "@/lib/sales";
import { money } from "@/lib/lang";
import { fmtCur, type Cur } from "@/lib/foreign-prices";
import { getLang } from "@/lib/lang-server";
import { tr, locale } from "@/lib/lang";


type Row = {
  id: string;
  client_name: string;
  client_email: string | null;
  photos: string[];
  note: string | null;
  updated_at: string;
};


// Ulubione zdjęcia wybrane przez klientów tej galerii
export default async function SelectionsTab({
  id,
  photos,
  selling = false,
  sale = null,
  edited = [],
}: {
  id: string;
  selling?: boolean;
  // ustawienia sprzedaży galerii – do wyceny wyborów, w których klient nie złożył jeszcze zamówienia
  sale?: { included: number; extraPrice: number; cur?: Cur; packagePrice?: number; prepaid?: number } | null;
  edited?: string[];
  photos: { name: string; fileName: string; url: string; dl: string }[];
}) {
  const { supabase } = await getUser();
  const lang = await getLang();
  const t = (pl: string, en: string) => tr(lang, pl, en);
  const fmt = new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });
  // wybory klientów (Supabase) i zamówienia (R2) czytamy naraz, a nie jedno po drugim
  const [{ data, error }, orders] = await Promise.all([
    supabase
      .from("selections")
      .select("id, client_name, client_email, photos, note, updated_at")
      .eq("gallery_id", id)
      .order("updated_at", { ascending: false }),
    listSaleOrders(id).catch(() => new Map<string, SaleOrder>()),
  ]);

  if (error) {
    return (
      <p className="warn-inline">
        {t("Wybory klientów nie są jeszcze włączone.", "Client selections are not enabled yet.")}
        <br />
        <small>
          {t("Szczegóły", "Details")}: {error.code ?? ""} {error.message}
        </small>
      </p>
    );
  }

  // wcześniej wysłane wersje wyborów (gdy klient potem coś odznaczył albo zmienił)
  const history = new Map<string, SentVersion[]>(
    await Promise.all(((data ?? []) as Row[]).map(async (r) => [r.id, await getSentHistory(id, r.id)] as [string, SentVersion[]])),
  );
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

  const cash = (n: number, cur?: Cur) => (cur ? fmtCur(n, cur) : money(n, lang, n % 1 !== 0));
  // Złożone zamówienia na górze, potem pozostałe wybory
  const rows = ((data ?? []) as Row[]).sort((a, b) => Number(orders.has(b.id)) - Number(orders.has(a.id)));
  const statusLabel = (o: SaleOrder) =>
    o.status === "delivered"
      ? o.paidBy === "card"
        ? t("Opłacone kartą – zdjęcia udostępnione", "Paid by card – photos delivered")
        : t("Zdjęcia udostępnione", "Photos delivered")
      : o.status === "paid"
        ? t("Opłacone", "Paid")
        : o.total > 0
          ? t("Czeka na wpłatę", "Awaiting payment")
          : t("Do udostępnienia", "To deliver");
  const byName = new Map(photos.map((p) => [p.name, p]));

  if (rows.length === 0) {
    return (
      <div className="empty-state">
        {selling && <p className="hint-inline">{t("Sprzedaż zdjęć jest włączona – zamówienia klientów pojawią się tutaj.", "Photo sales are on – client orders will appear here.")}</p>}
        <p>{t("Nikt jeszcze nie wybrał ulubionych zdjęć.", "No one has picked favourite photos yet.")}</p>
        <p className="hint-inline">{t("Klient zaznacza serduszkiem zdjęcia w galerii, a jego wybór pojawi się tutaj.", "Your client marks photos with a heart in the gallery, and the selection appears here.")}</p>
      </div>
    );
  }

  return (
    <div className="selections">
      {rows.map((r) => {
        const o = orders.get(r.id);
        const bonusSet = new Set(o?.bonus ?? []);
        const items = [...(o?.photos ?? r.photos), ...(o?.bonus ?? [])].map((n) => byName.get(n)).filter((p): p is NonNullable<typeof p> => Boolean(p));
        return (
          <article key={r.id} className="settings-card selection">
            <header className="selection-head">
              <div>
                <h2>{r.client_name}</h2>
                <p className="hint-inline">
                  {r.client_email && (
                    <>
                      <a href={`mailto:${r.client_email}`}>{r.client_email}</a> ·{" "}
                    </>
                  )}
                  {items.length} {items.length === 1 ? t("zdjęcie", "photo") : t("zdjęć", "photos")} · {t("zmiana", "updated")} {fmt.format(new Date(r.updated_at))}
                </p>
              </div>
              <SelectionActions galleryId={id} selectionId={r.id} name={r.client_name} fileNames={items.map((p) => p.fileName)} files={items.map((p) => ({ url: p.dl, fileName: p.fileName }))} />
            </header>
            {o && (
              <div className="order-box">
                <div className="ob-top">
                  <div className="ob-title">
                    <span className={`order-status ${o.status}`}>{statusLabel(o)}</span>
                    <b>
                      {t("Zamówienie", "Order")} {o.ref}
                    </b>
                  </div>
                  <div className="ob-sum">
                    {o.total > 0 && orderPaid(o).paid > 0 && orderPaid(o).left > 0 ? (
                      <>
                        <strong>{cash(orderPaid(o).left, o.cur)}</strong>
                        <span>
                          {t("zostało z", "left of")} {cash(o.total, o.cur)}
                        </span>
                      </>
                    ) : (
                      <>
                        <strong>{o.total > 0 ? cash(o.total, o.cur) : t("bez dopłaty", "no extra payment")}</strong>
                        {o.total > 0 && <span>{orderPaid(o).left > 0 ? t("do zapłaty", "to pay") : t("opłacone", "paid")}</span>}
                      </>
                    )}
                  </div>
                </div>
                <dl className="ob-facts">
                  <div>
                    <dt>{t("Zdjęcia", "Photos")}</dt>
                    <dd>{o.photos.length}</dd>
                  </div>
                  {o.deliveredPhotos?.length ? (
                    <div>
                      <dt>{t("Już udostępnione", "Already delivered")}</dt>
                      <dd>{o.deliveredPhotos.length}</dd>
                    </div>
                  ) : o.included > 0 ? (
                    <div>
                      <dt>{t("W pakiecie", "Included")}</dt>
                      <dd>{Math.min(o.photos.length, o.included)}</dd>
                    </div>
                  ) : null}
                  {o.extra > 0 && (
                    <div>
                      <dt>{t("Dodatkowe", "Extra")}</dt>
                      <dd>
                        {o.extra} × {cash(o.extraPrice, o.cur)}
                      </dd>
                    </div>
                  )}
                  {o.packagePrice ? (
                    <div>
                      <dt>{t("Pakiet", "Package")}</dt>
                      <dd>{cash(o.packagePrice, o.cur)}</dd>
                    </div>
                  ) : null}
                  {o.packagePrice || o.prepaid ? (
                    <div>
                      <dt>{t("Wartość razem", "Total value")}</dt>
                      <dd>{cash((o.packagePrice ?? 0) + o.extra * o.extraPrice, o.cur)}</dd>
                    </div>
                  ) : null}
                  {o.prepaid ? (
                    <div>
                      <dt>{t("Wpłacono wcześniej (zadatek)", "Paid earlier (deposit)")}</dt>
                      <dd>−{cash(o.prepaid, o.cur)}</dd>
                    </div>
                  ) : null}
                  {o.total > 0 && (
                    <>
                      <div>
                        <dt>{t("Do zapłaty", "To pay")}</dt>
                        <dd>{cash(o.total, o.cur)}</dd>
                      </div>
                      <div>
                        <dt>{t("Wpłacono w galerii", "Paid since order")}</dt>
                        <dd>{cash(orderPaid(o).paid, o.cur)}</dd>
                      </div>
                      <div className={orderPaid(o).left > 0 ? "ob-left" : "ob-left done"}>
                        <dt>{t("Zostało do zapłaty", "Left to pay")}</dt>
                        <dd>{cash(orderPaid(o).left, o.cur)}</dd>
                      </div>
                    </>
                  )}
                  {o.total > 0 && !o.cur && (
                    <div>
                      <dt>{t("Tytuł przelewu", "Transfer title")}</dt>
                      <dd>…{o.ref}</dd>
                    </div>
                  )}
                </dl>
                <div className="ob-bottom">
                  <OrderActions galleryId={id} selection={r.id} status={o.status} total={o.total} paid={orderPaid(o).paid} card={o.paidBy === "card"} />
                  <ClientLink url={`${siteUrl()}/galeria/${id}/moje/${r.id}`} />
                </div>
              </div>
            )}
            {!o && sale && items.length > 0 && (() => {
              const q = saleQuote(items.length, sale, true);
              return (
                <div className="order-box ob-estimate">
                  <div className="ob-top">
                    <div className="ob-title">
                      <span className="order-status">{t("Wycena wyboru", "Selection quote")}</span>
                      <b>{t("Klient nie kliknął jeszcze „Zamawiam”", "The client has not ordered yet")}</b>
                    </div>
                    <div className="ob-sum">
                      <strong>{q.due > 0 ? cash(q.due, sale.cur) : t("bez dopłaty", "no extra payment")}</strong>
                      {q.due > 0 && <span>{t("do zapłaty", "to pay")}</span>}
                    </div>
                  </div>
                  <dl className="ob-facts">
                    <div>
                      <dt>{t("Zdjęcia", "Photos")}</dt>
                      <dd>{items.length}</dd>
                    </div>
                    <div>
                      <dt>{t("W pakiecie", "Included")}</dt>
                      <dd>{Math.min(items.length, sale.included)}</dd>
                    </div>
                    {q.packagePrice > 0 && (
                      <div>
                        <dt>{t("Pakiet", "Package")}</dt>
                        <dd>{cash(q.packagePrice, sale.cur)}</dd>
                      </div>
                    )}
                    <div>
                      <dt>{t("Dodatkowe", "Extra")}</dt>
                      <dd>
                        {q.extra} × {cash(sale.extraPrice, sale.cur)} = {cash(q.extrasTotal, sale.cur)}
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Wartość razem", "Total value")}</dt>
                      <dd>{cash(q.value, sale.cur)}</dd>
                    </div>
                    <div>
                      <dt>{t("Wpłacono", "Paid")}</dt>
                      <dd>{cash(q.prepaid, sale.cur)}</dd>
                    </div>
                    <div className={q.due > 0 ? "ob-left" : "ob-left done"}>
                      <dt>{t("Zostało do zapłaty", "Left to pay")}</dt>
                      <dd>{cash(q.due, sale.cur)}</dd>
                    </div>
                  </dl>
                  <p className="hint-inline">
                    {selling
                      ? t("Gdy klient kliknie „Zamawiam” w galerii, wycena zamieni się w zamówienie i zapiszesz w nim kolejne wpłaty.", "Once the client clicks “Order” in the gallery, this becomes an order where you can record payments.")
                      : t("Sprzedaż zdjęć jest wyłączona – to tylko wycena według ustawień z zakładki „Sprzedaż zdjęć”.", "Photo sales are off – this is only a quote based on your sales settings.")}
                  </p>
                </div>
              );
            })()}
            {o && (
              <BonusPhotos
                galleryId={id}
                selectionId={r.id}
                photos={photos.map((p) => ({ name: p.name, fileName: p.fileName, url: p.url }))}
                ordered={[...o.photos, ...(o.deliveredPhotos ?? [])]}
                bonus={o.bonus ?? []}
                ready={o.status === "delivered" || Boolean(o.deliveredPhotos?.length)}
                hasEmail={Boolean(o.clientEmail)}
              />
            )}
            {items.length > 0 && <ReplaceEdited galleryId={id} photos={items.map((p) => ({ name: p.name, fileName: p.fileName }))} edited={edited} />}
            {r.note && <blockquote className="selection-note">{r.note}</blockquote>}
            {(history.get(r.id) ?? [])
              .filter((v) => !same(v.photos, r.photos ?? []))
              .reverse()
              .map((v) => {
                const vItems = v.photos.map((n) => byName.get(n)).filter((p): p is NonNullable<typeof p> => Boolean(p));
                return (
                  <details key={v.at} className="sel-history">
                    <summary>
                      {t("Wcześniej wysłana wersja", "Earlier sent version")}: {fmt.format(new Date(v.at))} · {vItems.length} {vItems.length === 1 ? t("zdjęcie", "photo") : t("zdjęć", "photos")}
                    </summary>
                    <p className="hint-inline">
                      {t("Klient wysłał ten wybór, a potem go zmienił. Tak wyglądał w chwili wysłania.", "The client sent this selection and changed it later. This is how it looked when sent.")}
                    </p>
                    {v.note && <blockquote className="selection-note">{v.note}</blockquote>}
                    <CopyNames fileNames={vItems.map((p) => p.fileName)} />
                    <ul className="selection-grid">
                      {vItems.map((p) => (
                        <li key={p.name} title={p.fileName}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.url} alt={p.fileName} loading="lazy" />
                          <span>{p.fileName}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            {items.length > 0 ? (
              <ul className="selection-grid">
                {items.map((p) => (
                  <li key={p.name} title={p.fileName} className={[edited.includes(p.name) ? "is-edited" : "", bonusSet.has(p.name) ? "is-bonus" : ""].join(" ").trim() || undefined}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.fileName} loading="lazy" />
                    {bonusSet.has(p.name) && <em className="sel-bonus">{t("gratis", "gift")}</em>}
                    <span>{p.fileName}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="hint-inline">{t("Brak zaznaczonych zdjęć.", "No photos selected.")}</p>
            )}
          </article>
        );
      })}
    </div>
  );
}
