// Makiety funkcji Lenslie Studio do strony reklamowej /studio (sam CSS, bez danych prawdziwych klientów)
export type StudioMockKind = "hero" | "contract" | "deposit" | "survey" | "calendar" | "invoice" | "voucher" | "crew" | "delivery";

const ph = (n: number) => `url(/home/foto-${n}.jpg)`;

function Sig() {
  return (
    <svg viewBox="0 0 160 46" className="sm-sig-svg" aria-hidden>
      <path d="M6 32c10-18 18-24 22-16s-6 20 2 18 12-26 20-22-2 22 6 20 10-14 16-12 0 10 8 8 14-10 22-10 12 4 20 2 18-6 30-8" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function StudioMock({ kind, lang = "pl" }: { kind: StudioMockKind; lang?: "pl" | "en" }) {
  const en = lang === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const m = (n: number) => (en ? `£${n.toLocaleString("en-GB")}` : `${n.toLocaleString("pl-PL")} zł`);
  switch (kind) {
    case "hero":
      return (
        <div className="sm sm-hero" aria-hidden>
          <div className="sm-desk">
            <div className="sm-desk-top">
              <span />
              <span />
              <span />
              <i>Lenslie Studio</i>
            </div>
            <div className="sm-desk-body">
              <p className="sm-h">{t("Najbliższe zlecenia", "Upcoming jobs")}</p>
              {(en
                ? [
                    ["Emma & James", "14 Jun · Wedding · photos & video", "Signed", "ok"],
                    ["Olivia & Jack", "21 Jun · Wedding · photos", "Deposit ✓", "ok"],
                    ["Sophie & Harry", "5 Jul · Wedding · video", "Sent", "wait"],
                    ["Taylor family shoot", "12 Jul · Shoot", "Draft", "draft"],
                  ]
                : [
                    ["Julia & Marcel", "14 cze · Ślub · zdjęcia i film", "Podpisana", "ok"],
                    ["Oliwia & Kacper", "21 cze · Ślub · zdjęcia", "Zadatek ✓", "ok"],
                    ["Monika & Krystian", "5 lip · Ślub · film", "Wysłana", "wait"],
                    ["Sesja rodzinna Nowak", "12 lip · Sesja", "Szkic", "draft"],
                  ]
              ).map(([n, d, s, c]) => (
                <div key={n} className="sm-row">
                  <span className="sm-av">{n[0]}</span>
                  <span className="sm-row-t">
                    <b>{n}</b>
                    <small>{d}</small>
                  </span>
                  <em className={`sm-pill ${c}`}>{s}</em>
                </div>
              ))}
            </div>
          </div>
          <div className="sm-phone">
            <div className="sm-phone-in">
              <p className="sm-k">{t("Umowa", "Contract")}</p>
              <p className="sm-title">{t("Julia & Marcel", "Emma & James")}</p>
              <span className="sm-lines">
                <i />
                <i />
                <i className="s" />
              </span>
              <div className="sm-sign">
                <Sig />
                <small>{t("Podpisz się tutaj palcem", "Sign here with your finger")}</small>
              </div>
              <span className="sm-btn">{t("Podpisuję umowę", "Sign the contract")}</span>
            </div>
          </div>
          <div className="sm-toast">
            <span>✓</span>
            <p>
              <b>{t("Umowa podpisana", "Contract signed")}</b>
              <small>{t("Julia & Marcel · przed chwilą", "Emma & James · just now")}</small>
            </p>
          </div>
        </div>
      );
    case "contract":
      return (
        <div className="sm sm-card sm-doc" aria-hidden>
          <p className="sm-doc-h">{t("UMOWA O WYKONANIE REPORTAŻU ŚLUBNEGO", "WEDDING PHOTOGRAPHY AGREEMENT")}</p>
          <p className="sm-doc-p">{t("§ 1. Przedmiot umowy", "1. Services")}</p>
          <span className="sm-lines">
            <i />
            <i />
            <i className="s" />
          </span>
          <p className="sm-doc-p">{t("§ 2. Termin i miejsce · 14.06.2027, Kraków", "2. Date and venue · 14 June 2027, Bath")}</p>
          <span className="sm-lines">
            <i />
            <i className="s" />
          </span>
          <div className="sm-doc-sign">
            <div>
              <small>{t("Fotograf", "Photographer")}</small>
              <b>{t("Wysłana 2 maja", "Sent 2 May")}</b>
            </div>
            <div className="sm-doc-sig">
              <Sig />
              <small>{t("Julia Kowalska · 3 maja, 21:14", "Emma Clarke · 3 May, 9:14 pm")}</small>
            </div>
          </div>
          <span className="sm-stamp">✓ {t("Podpisana", "Signed")}</span>
        </div>
      );
    case "deposit":
      return (
        <div className="sm sm-card sm-pay" aria-hidden>
          <p className="sm-k">{t("Płatności", "Payments")}</p>
          <dl>
            <div>
              <dt>{t("Wynagrodzenie", "Fee")}</dt>
              <dd>{m(en ? 2400 : 6500)}</dd>
            </div>
            <div>
              <dt>{t("Zadatek", "Deposit")}</dt>
              <dd>
                {m(en ? 500 : 1500)} <em>{t("wpłacony ✓", "paid ✓")}</em>
              </dd>
            </div>
            <div>
              <dt>{t("Dopłata", "Balance")}</dt>
              <dd>
                {m(en ? 1900 : 5000)} · {t("w dniu ślubu", "on the day")}
              </dd>
            </div>
          </dl>
          {!en && (
          <div className="sm-qr">
            <span className="sm-qr-code">
              {Array.from({ length: 49 }, (_, i) => (
                <i key={i} className={(i * 7 + (i % 5) * 3) % 3 === 0 ? "on" : ""} />
              ))}
            </span>
            <small>Para skanuje kod w aplikacji banku – przelew uzupełnia się sam</small>
          </div>
          )}
          {en && (
            <div className="sm-qr">
              <small>Your clients see your bank details (IBAN, SWIFT, PayPal) right after signing – and get a confirmation e-mail for every payment.</small>
            </div>
          )}
          <div className="sm-bar">
            <span style={{ width: "23%" }} />
          </div>
          <small className="sm-muted">{en ? `Paid ${m(500)} of ${m(2400)}` : "Wpłacono 1 500 z 6 500 zł"}</small>
        </div>
      );
    case "survey":
      return (
        <div className="sm sm-card sm-survey" aria-hidden>
          <p className="sm-k">{t("Ankieta przed ślubem", "Pre-wedding questionnaire")}</p>
          <div className="sm-prog">
            <span style={{ width: "72%" }} />
          </div>
          <p className="sm-q">{t("Plan dnia", "Timeline")}</p>
          {(en
            ? [
                ["1:00 pm", "Bridal prep"],
                ["3:30 pm", "Ceremony · St Mary's"],
                ["5:00 pm", "Reception · Orchard Barn"],
                ["9:00 pm", "Cake & first dance"],
              ]
            : [
                ["13:00", "Przygotowania – Panna Młoda"],
                ["15:30", "Ślub · Bazylika Mariacka"],
                ["17:00", "Przyjęcie · Dwór Sieraków"],
                ["21:00", "Tort i pierwszy taniec"],
              ]
          ).map(([h, w]) => (
            <div key={h} className="sm-sched">
              <b>{h}</b>
              <span>{w}</span>
            </div>
          ))}
          <p className="sm-q">{t("Ważne osoby", "Key people")}</p>
          <div className="sm-tags">
            <span>{t("Świadkowa – Ola", "Maid of honour – Lucy")}</span>
            <span>{t("Babcia Hania", "Grandma Rose")}</span>
            <span>{t("Świadek – Tomek", "Best man – Tom")}</span>
          </div>
        </div>
      );
    case "calendar":
      return (
        <div className="sm sm-card sm-cal" aria-hidden>
          <div className="sm-cal-h">
            <b>{t("Czerwiec 2027", "June 2027")}</b>
            <small>{t("4 zlecenia", "4 jobs")}</small>
          </div>
          <div className="sm-cal-g">
            {(en ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"]).map((d) => (
              <span key={d} className="sm-cal-d">
                {d}
              </span>
            ))}
            {Array.from({ length: 30 }, (_, i) => {
              const day = i + 1;
              const ev = day === 5 ? "a" : day === 12 ? "b" : day === 19 ? "a" : day === 26 ? "c" : "";
              return (
                <span key={i} className={`sm-cal-c${ev ? ` ev ${ev}` : ""}${day === 12 ? " two" : ""}`}>
                  {day}
                </span>
              );
            })}
          </div>
          <div className="sm-cal-sync">
            <span>↻</span> {t("Synchronizacja z kalendarzem w telefonie", "Syncs with the calendar on your phone")}
          </div>
        </div>
      );
    case "invoice":
      return (
        <div className="sm sm-card sm-inv" aria-hidden>
          <div className="sm-inv-h">
            <p>
              <small>Faktura</small>
              <b>FV 18/06/2027</b>
            </p>
            <span className="sm-ksef">KSeF ✓</span>
          </div>
          <div className="sm-inv-row">
            <span>Reportaż ślubny – zdjęcia i film</span>
            <b>6 500,00 zł</b>
          </div>
          <div className="sm-inv-row muted">
            <span>Zadatek rozliczony</span>
            <b>− 1 500,00 zł</b>
          </div>
          <div className="sm-inv-sum">
            <span>Do zapłaty</span>
            <b>5 000,00 zł</b>
          </div>
          <small className="sm-muted">Numer KSeF: 1234567890-20270618-8F2A…</small>
        </div>
      );
    case "voucher":
      return (
        <div className="sm sm-voucher" aria-hidden>
          <div className="sm-vc" style={{ backgroundImage: ph(5) }}>
            <span className="sm-vc-in">
              <small>{t("Bon podarunkowy", "Gift voucher")}</small>
              <b>{t("Sesja narzeczeńska", "Engagement shoot")}</b>
              <em>{m(en ? 300 : 800)}</em>
              <i>{t("Kod", "Code")}: LS-7Q4K</i>
            </span>
          </div>
          <div className="sm-vc-sold">
            <span>✓</span>
            <p>
              <b>
                {t("Wpłata potwierdzona", "Payment confirmed")} · {m(en ? 300 : 800)}
              </b>
              <small>{t("Bon wysłany klientowi mailem", "Voucher e-mailed to the buyer")}</small>
            </p>
          </div>
        </div>
      );
    case "crew":
      return (
        <div className="sm sm-card sm-crew" aria-hidden>
          <p className="sm-k">{t("Ekipa · 14 czerwca", "Crew · 14 June")}</p>
          {(en
            ? [
                ["A", "Alex", "Lead photographer", "ok"],
                ["K", "Kate", "Second shooter", "ok"],
                ["M", "Matt", "Videographer", "wait"],
              ]
            : [
                ["A", "Adam", "Fotograf główny", "ok"],
                ["K", "Kasia", "Drugi fotograf", "ok"],
                ["M", "Michał", "Operator kamery", "wait"],
              ]
          ).map(([a, n, r, s]) => (
            <div key={n} className="sm-row">
              <span className="sm-av">{a}</span>
              <span className="sm-row-t">
                <b>{n}</b>
                <small>{r}</small>
              </span>
              <em className={`sm-pill ${s}`}>{s === "ok" ? t("Powiadomiony", "Notified") : t("Wyślij", "Send")}</em>
            </div>
          ))}
          <p className="sm-k" style={{ marginTop: 14 }}>
            {t("Zadania", "Tasks")}
          </p>
          {(en
            ? [
                ["Pre-wedding meeting", true],
                ["Check the timeline from the questionnaire", true],
                ["Cull the photos", false],
                ["Send the gallery", false],
              ]
            : [
                ["Spotkanie przed ślubem", true],
                ["Sprawdzić plan dnia z ankiety", true],
                ["Selekcja zdjęć", false],
                ["Wysłać galerię parze", false],
              ]
          ).map(([t, d]) => (
            <div key={String(t)} className={`sm-task${d ? " done" : ""}`}>
              <span>{d ? "✓" : ""}</span>
              {t}
            </div>
          ))}
        </div>
      );
    case "delivery":
      return (
        <div className="sm sm-card sm-del" aria-hidden>
          <p className="sm-k">{t("Wydanie zdjęć", "Delivery")}</p>
          {(en
            ? [
                ["Emma & James", "4 TB disk · Seagate", 12, 60],
                ["Olivia & Jack", "2 TB disk · WD", 38, 60],
                ["Sophie & Harry", "Delivered ✓", 60, 60],
              ]
            : [
                ["Julia & Marcel", "Dysk 4 TB · Seagate", 12, 60],
                ["Oliwia & Kacper", "Dysk 2 TB · WD", 38, 60],
                ["Monika & Krystian", "Wydane ✓", 60, 60],
              ]
          ).map(([n, d, x, all]) => {
            const left = Number(all) - Number(x);
            return (
              <div key={String(n)} className="sm-del-r">
                <p>
                  <b>{n}</b>
                  <small>{d}</small>
                </p>
                <div className="sm-bar">
                  <span style={{ width: `${(Number(x) / Number(all)) * 100}%` }} className={left === 0 ? "done" : left < 25 ? "warn" : ""} />
                </div>
                <small className="sm-muted">{left === 0 ? t("Galeria wysłana parze", "Gallery sent to the clients") : en ? `${left} days to the contract deadline` : `${left} dni do terminu z umowy`}</small>
              </div>
            );
          })}
        </div>
      );
  }
}
