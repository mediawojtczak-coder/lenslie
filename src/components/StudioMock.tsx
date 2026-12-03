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

export default function StudioMock({ kind }: { kind: StudioMockKind }) {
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
              <p className="sm-h">Najbliższe zlecenia</p>
              {[
                ["Julia & Marcel", "14 cze · Ślub · zdjęcia i film", "Podpisana", "ok"],
                ["Oliwia & Kacper", "21 cze · Ślub · zdjęcia", "Zadatek ✓", "ok"],
                ["Monika & Krystian", "5 lip · Ślub · film", "Wysłana", "wait"],
                ["Sesja rodzinna Nowak", "12 lip · Sesja", "Szkic", "draft"],
              ].map(([n, d, s, c]) => (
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
              <p className="sm-k">Umowa</p>
              <p className="sm-title">Julia & Marcel</p>
              <span className="sm-lines">
                <i />
                <i />
                <i className="s" />
              </span>
              <div className="sm-sign">
                <Sig />
                <small>Podpisz się tutaj palcem</small>
              </div>
              <span className="sm-btn">Podpisuję umowę</span>
            </div>
          </div>
          <div className="sm-toast">
            <span>✓</span>
            <p>
              <b>Umowa podpisana</b>
              <small>Julia & Marcel · przed chwilą</small>
            </p>
          </div>
        </div>
      );
    case "contract":
      return (
        <div className="sm sm-card sm-doc" aria-hidden>
          <p className="sm-doc-h">UMOWA O WYKONANIE REPORTAŻU ŚLUBNEGO</p>
          <p className="sm-doc-p">§ 1. Przedmiot umowy</p>
          <span className="sm-lines">
            <i />
            <i />
            <i className="s" />
          </span>
          <p className="sm-doc-p">§ 2. Termin i miejsce · 14.06.2027, Kraków</p>
          <span className="sm-lines">
            <i />
            <i className="s" />
          </span>
          <div className="sm-doc-sign">
            <div>
              <small>Fotograf</small>
              <b>Wysłana 2 maja</b>
            </div>
            <div className="sm-doc-sig">
              <Sig />
              <small>Julia Kowalska · 3 maja, 21:14</small>
            </div>
          </div>
          <span className="sm-stamp">✓ Podpisana</span>
        </div>
      );
    case "deposit":
      return (
        <div className="sm sm-card sm-pay" aria-hidden>
          <p className="sm-k">Płatności</p>
          <dl>
            <div>
              <dt>Wynagrodzenie</dt>
              <dd>6 500 zł</dd>
            </div>
            <div>
              <dt>Zadatek</dt>
              <dd>
                1 500 zł <em>wpłacony ✓</em>
              </dd>
            </div>
            <div>
              <dt>Dopłata</dt>
              <dd>5 000 zł · w dniu ślubu</dd>
            </div>
          </dl>
          <div className="sm-qr">
            <span className="sm-qr-code">
              {Array.from({ length: 49 }, (_, i) => (
                <i key={i} className={(i * 7 + (i % 5) * 3) % 3 === 0 ? "on" : ""} />
              ))}
            </span>
            <small>Para skanuje kod w aplikacji banku – przelew uzupełnia się sam</small>
          </div>
          <div className="sm-bar">
            <span style={{ width: "23%" }} />
          </div>
          <small className="sm-muted">Wpłacono 1 500 z 6 500 zł</small>
        </div>
      );
    case "survey":
      return (
        <div className="sm sm-card sm-survey" aria-hidden>
          <p className="sm-k">Ankieta przed ślubem</p>
          <div className="sm-prog">
            <span style={{ width: "72%" }} />
          </div>
          <p className="sm-q">Plan dnia</p>
          {[
            ["13:00", "Przygotowania – Panna Młoda"],
            ["15:30", "Ślub · Bazylika Mariacka"],
            ["17:00", "Przyjęcie · Dwór Sieraków"],
            ["21:00", "Tort i pierwszy taniec"],
          ].map(([h, w]) => (
            <div key={h} className="sm-sched">
              <b>{h}</b>
              <span>{w}</span>
            </div>
          ))}
          <p className="sm-q">Ważne osoby</p>
          <div className="sm-tags">
            <span>Świadkowa – Ola</span>
            <span>Babcia Hania</span>
            <span>Świadek – Tomek</span>
          </div>
        </div>
      );
    case "calendar":
      return (
        <div className="sm sm-card sm-cal" aria-hidden>
          <div className="sm-cal-h">
            <b>Czerwiec 2027</b>
            <small>4 zlecenia</small>
          </div>
          <div className="sm-cal-g">
            {["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"].map((d) => (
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
            <span>↻</span> Synchronizacja z kalendarzem w telefonie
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
              <small>Bon podarunkowy</small>
              <b>Sesja narzeczeńska</b>
              <em>800 zł</em>
              <i>Kod: LS-7Q4K</i>
            </span>
          </div>
          <div className="sm-vc-sold">
            <span>✓</span>
            <p>
              <b>Wpłata potwierdzona · 800 zł</b>
              <small>Bon wysłany klientowi mailem</small>
            </p>
          </div>
        </div>
      );
    case "crew":
      return (
        <div className="sm sm-card sm-crew" aria-hidden>
          <p className="sm-k">Ekipa · 14 czerwca</p>
          {[
            ["A", "Adam", "Fotograf główny", "ok"],
            ["K", "Kasia", "Drugi fotograf", "ok"],
            ["M", "Michał", "Operator kamery", "wait"],
          ].map(([a, n, r, s]) => (
            <div key={n} className="sm-row">
              <span className="sm-av">{a}</span>
              <span className="sm-row-t">
                <b>{n}</b>
                <small>{r}</small>
              </span>
              <em className={`sm-pill ${s}`}>{s === "ok" ? "Powiadomiony" : "Wyślij"}</em>
            </div>
          ))}
          <p className="sm-k" style={{ marginTop: 14 }}>
            Zadania
          </p>
          {[
            ["Spotkanie przed ślubem", true],
            ["Sprawdzić plan dnia z ankiety", true],
            ["Selekcja zdjęć", false],
            ["Wysłać galerię parze", false],
          ].map(([t, d]) => (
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
          <p className="sm-k">Wydanie zdjęć</p>
          {[
            ["Julia & Marcel", "Dysk 4 TB · Seagate", 12, 60],
            ["Oliwia & Kacper", "Dysk 2 TB · WD", 38, 60],
            ["Monika & Krystian", "Wydane ✓", 60, 60],
          ].map(([n, d, x, all]) => {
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
                <small className="sm-muted">{left === 0 ? "Galeria wysłana parze" : `${left} dni do terminu z umowy`}</small>
              </div>
            );
          })}
        </div>
      );
  }
}
