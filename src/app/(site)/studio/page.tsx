import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { seatsLeft, STUDIO_SEATS } from "@/lib/studio-seats";
import StudioMock, { type StudioMockKind } from "@/components/StudioMock";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lenslie Studio – umowy online, kalendarz i obsługa klienta dla fotografa (beta za darmo) | Lenslie",
  description:
    "Umowy podpisywane palcem na telefonie, zadatki, ankiety dla par, kalendarz zleceń, faktury z KSeF, bony podarunkowe, ekipa i wydanie zdjęć – w jednym panelu z galeriami. Za darmo dla pierwszych 100 fotografów.",
  alternates: { canonical: "/studio" },
};

// Przebieg zlecenia – od zapytania do wydania zdjęć
const FLOW: [string, string][] = [
  ["Umowa", "Wysyłasz link, para podpisuje palcem"],
  ["Zadatek", "Kod QR do przelewu, wpłata odhaczona"],
  ["Ankieta", "Plan dnia, adresy i ważne osoby"],
  ["Dzień zdjęć", "Kalendarz i ekipa z harmonogramem"],
  ["Faktura", "Wystawiona i wysłana do KSeF"],
  ["Wydanie", "Galeria Lenslie wysłana parze"],
];

type Row = { kind: StudioMockKind; kicker: string; title: string; text: string; points: string[] };
const ROWS: Row[] = [
  {
    kind: "contract",
    kicker: "Umowy online",
    title: "Umowa podpisana jeszcze tego samego wieczoru",
    text: "Bez drukowania, skanów i wysyłania PDF-ów tam i z powrotem. Para dostaje link, czyta umowę na telefonie i podpisuje palcem. Ty od razu widzisz podpis, a oboje dostajecie kopię mailem.",
    points: ["Własne wzory umów – na zdjęcia, film albo jedno i drugie", "Dane pary, termin i cena wstawiają się same", "Zgoda na portfolio zaznaczana przy podpisie", "Umowy podpisane wcześniej na papierze też dodasz"],
  },
  {
    kind: "deposit",
    kicker: "Zadatki i wpłaty",
    title: "Wiesz, kto zapłacił – bez przeglądania wyciągów",
    text: "Po podpisaniu para widzi dane do przelewu i kod QR, który wypełnia przelew w aplikacji banku. Pieniądze trafiają prosto na Twoje konto, a Ty jednym kliknięciem odhaczasz wpłatę i wysyłasz potwierdzenie.",
    points: ["Zadatek, dopłata i każda kolejna wpłata w jednym miejscu", "Para zawsze widzi, ile zostało do zapłaty", "Potwierdzenie wpłaty mailem – jednym kliknięciem", "Lenslie nie pobiera prowizji od Twoich wpłat"],
  },
  {
    kind: "survey",
    kicker: "Ankieta dla pary",
    title: "Wszystko o dniu ślubu – zanim zapytasz",
    text: "Para wypełnia ankietę w swoim tempie: plan dnia, adresy przygotowań, kościoła i sali, ważne osoby i życzenia co do zdjęć. Wszystko zapisuje się samo, a 30 dni przed uroczystością dostają przypomnienie, jeśli czegoś brakuje.",
    points: ["Pytania dopasowane do ślubu, chrzcin, komunii, osiemnastki i sesji", "Harmonogram trafia prosto do maila dla ekipy", "Widzisz postęp wypełniania w karcie klienta"],
  },
  {
    kind: "calendar",
    kicker: "Klienci i kalendarz",
    title: "Wszystkie zlecenia w jednym kalendarzu",
    text: "Najbliższe zlecenia zawsze na górze, minione niżej. Widzisz wolne terminy, kilka zleceń w jeden dzień i status każdej umowy. Kalendarz zsynchronizujesz z telefonem, więc terminy masz zawsze przy sobie.",
    points: ["Status: szkic, wysłana, podpisana, opłacona", "Kalendarz w telefonie (Google, Apple, Outlook)", "Karta klienta: umowa, wpłaty, ankieta i notatki razem"],
  },
  {
    kind: "invoice",
    kicker: "Faktury z KSeF",
    title: "Faktura wystawiona z karty klienta",
    text: "Dane pary, kwoty i wpłacony zadatek są już w Studio, więc fakturę wystawiasz w kilka sekund i wysyłasz prosto do Krajowego Systemu e-Faktur. Bez przepisywania do osobnego programu.",
    points: ["Zgodna z KSeF, z numerem nadanym przez system", "Rozliczenie zadatku na fakturze końcowej", "Wszystkie faktury w jednym zestawieniu"],
  },
  {
    kind: "voucher",
    kicker: "Bony podarunkowe",
    title: "Sprzedawaj sesje jako prezent",
    text: "Własna strona z bonami na sesje: klient wybiera bon i wpłaca pieniądze bezpośrednio na Twoje konto – przelewem albo BLIK-iem. Gdy potwierdzisz wpłatę, dostaje mailem elegancki bon do wydruku z unikalnym kodem.",
    points: ["Gotowa strona z bonami pod Twoją marką", "Idealne na święta, Walentynki i Dzień Matki", "Bez prowizji – pieniądze od razu u Ciebie"],
  },
  {
    kind: "crew",
    kicker: "Ekipa i zadania",
    title: "Drugi fotograf wie wszystko bez telefonów",
    text: "Przypisujesz do zlecenia drugiego fotografa albo operatora, a on dostaje maila z godziną, adresami i planem dnia z ankiety. Do każdego zlecenia masz listę zadań – od spotkania przed ślubem po wysłanie galerii.",
    points: ["Twoja ekipa z rolami i kontaktem", "Mail do ekipy jednym kliknięciem", "Gotowa lista zadań do każdego zlecenia"],
  },
  {
    kind: "delivery",
    kicker: "Dyski i wydanie zdjęć",
    title: "Nie przegapisz terminu oddania zdjęć",
    text: "Studio liczy dni do terminu z umowy i pokazuje, które zlecenia czekają najdłużej. Zapisujesz, na którym dysku leżą zdjęcia, a gotową galerię Lenslie wysyłasz parze prosto z karty klienta.",
    points: ["Licznik dni do terminu wydania z umowy", "Wiesz, na którym dysku jest każda realizacja", "Galeria i umowa w jednym miejscu dla pary"],
  },
];

const FAQ: [string, string][] = [
  ["Czy Lenslie Studio jest naprawdę darmowe?", "Tak. W wersji beta Studio jest za darmo dla pierwszych 100 fotografów. Jeśli kiedyś będzie płatne, uprzedzimy Cię z dużym wyprzedzeniem."],
  [
    "Co dostanę po zakończeniu bety?",
    "Każdy, kto pomoże nam rozwijać Studio – korzysta z niego i pisze, czego brakuje – dostanie rok abonamentu za darmo. Najbardziej aktywnych nagrodzimy darmowym dostępem dożywotnio.",
  ],
  ["Kto ma dostęp do danych moich klientów?", "Tylko Ty. Nie widzi ich nikt inny – ani inni użytkownicy, ani zespół Lenslie. Studio dodatkowo zabezpieczasz kodem PIN albo Google Authenticator, a dane są przechowywane w Unii Europejskiej."],
  ["Czy podpis palcem na telefonie jest ważny?", "Umowa podpisana w Lenslie to umowa zawarta w formie dokumentowej: zapisujemy treść, podpis, datę i kontrolny skrót treści, a obie strony dostają kopię mailem. Dla umów z parami na usługi fotograficzne to w zupełności wystarcza."],
  ["Czy para musi zakładać konto?", "Nie. Para dostaje link do swojej strony – tam podpisuje umowę, widzi płatności, wypełnia ankietę, a na końcu znajduje swoją galerię."],
  ["Muszę używać galerii Lenslie, żeby korzystać ze Studio?", "Nie musisz, ale razem działa to najlepiej: gotową galerię wysyłasz parze prosto z karty klienta, a para ma umowę, płatności i zdjęcia w jednym miejscu."],
  ["Co, jeśli zajmę miejsce, ale nie zacznę korzystać?", "Miejsce, w którym przez 30 dni nie pojawi się żaden klient, przechodzi na kolejną osobę z listy oczekujących. Uprzedzimy Cię tydzień wcześniej."],
];

export default async function StudioPage() {
  const left = await seatsLeft().catch(() => STUDIO_SEATS);
  const pct = Math.round(((STUDIO_SEATS - left) / STUDIO_SEATS) * 100);
  const seats = (
    <div className="sj-seats st-seats">
      <div className="sj-bar">
        <span style={{ width: `${Math.min(100, Math.max(4, pct))}%` }} />
      </div>
      <p>{left > 0 ? <>Zostało <b>{left}</b> z {STUDIO_SEATS} darmowych miejsc</> : <>Wszystkie miejsca zajęte – zapisz się na listę oczekujących</>}</p>
    </div>
  );
  return (
    <div className="fs st-lp">
      <section className="fs-hero st-hero">
        <div className="fs-copy">
          <p className="fs-kicker">Nowość · beta za darmo</p>
          <h1>
            Cała obsługa klienta.
            <br />
            <em>W jednym miejscu.</em>
          </h1>
          <p className="fs-lead">
            Lenslie Studio prowadzi Twoje zlecenie od umowy do oddania zdjęć: podpis palcem na telefonie, zadatek, ankieta dla pary, kalendarz, ekipa i faktura z KSeF – w tym samym panelu, w którym oddajesz galerie.
          </p>
          {seats}
          <div className="fs-ctas">
            <Link href="/rejestracja" className="btn btn-dark">
              Zajmij darmowe miejsce
            </Link>
            <Link href="/logowanie" className="fs-link">
              Mam konto – zaloguj się
            </Link>
          </div>
        </div>
        <div className="st-visual">
          <StudioMock kind="hero" />
        </div>
      </section>

      <section className="st-flow">
        <p className="fs-label">Jedno zlecenie, od początku do końca</p>
        <ol>
          {FLOW.map(([h, p], i) => (
            <li key={h}>
              <span>{i + 1}</span>
              <b>{h}</b>
              <small>{p}</small>
            </li>
          ))}
        </ol>
      </section>

      {ROWS.map((r, i) => (
        <section key={r.kind} className={`st-row${i % 2 ? " flip" : ""}`}>
          <div className="st-row-vis">
            <StudioMock kind={r.kind} />
          </div>
          <div className="st-row-copy">
            <p className="st-k">{r.kicker}</p>
            <h2>{r.title}</h2>
            <p>{r.text}</p>
            <ul className="fs-list">
              {r.points.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </section>
      ))}

      <section className="fs-privacy">
        <h2>Dane Twoich klientów widzisz tylko Ty</h2>
        <div className="fs-privacy-grid">
          <p>
            <strong>Tylko dla Ciebie</strong> Nikt inny nie ma dostępu do umów, podpisów i danych par – ani inni użytkownicy, ani zespół Lenslie.
          </p>
          <p>
            <strong>PIN albo Google Authenticator</strong> Studio otwiera się dopiero po podaniu kodu – nawet na odblokowanym telefonie czy komputerze.
          </p>
          <p>
            <strong>Serwery w Unii Europejskiej</strong> Dane przechowujemy w UE, nie sprzedajemy ich i nie wysyłamy Twoim klientom żadnych reklam.
          </p>
        </div>
      </section>

      <section className="st-beta">
        <div>
          <p className="st-k">Beta tworzona z fotografami</p>
          <h2>Pomóż nam rozwijać Studio – i zyskaj</h2>
          <p>Studio budujemy razem z fotografami. W panelu jest przycisk „Czego brakuje Ci w Studio?” – każda wiadomość trafia prosto do zespołu.</p>
        </div>
        <ul>
          <li>
            <b>Za darmo</b>
            <span>przez cały okres beta</span>
          </li>
          <li>
            <b>Rok gratis</b>
            <span>po becie dla każdego, kto pomoże</span>
          </li>
          <li>
            <b>Dożywotnio</b>
            <span>dla najbardziej aktywnych</span>
          </li>
        </ul>
      </section>

      <section className="st-faq">
        <p className="fs-label">Najczęstsze pytania</p>
        {FAQ.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <section className="fs-cta">
        <h2>Mniej papierów. Więcej fotografowania.</h2>
        <p>Załóż konto, kliknij „Studio” w panelu i dodaj pierwszego klienta – zajmie Ci to minutę.</p>
        {seats}
        <div className="fs-ctas center">
          <Link href="/rejestracja" className="btn btn-dark">
            Zajmij darmowe miejsce
          </Link>
        </div>
      </section>
    </div>
  );
}
