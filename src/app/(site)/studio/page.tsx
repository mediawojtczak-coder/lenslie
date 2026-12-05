import TutorialVideo from "@/components/TutorialVideo";
import Link from "@/components/SiteLink";
import type { Metadata } from "next";
import { seatsLeft, STUDIO_SEATS } from "@/lib/studio-seats";
import StudioMock, { type StudioMockKind } from "@/components/StudioMock";
import { getLang } from "@/lib/lang-server";
import { langAlternates } from "@/lib/en-paths";
import { STUDIO_EN_READY } from "@/lib/studio-kinds";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  if (lang === "en")
    return {
      title: "Lenslie Studio – contracts and clients for photographers",
      description:
        "Contracts signed with a finger on a phone, deposits, client questionnaires, a job calendar, gift vouchers, crew and delivery – in one dashboard with your galleries. Free for the first 100 photographers.",
      alternates: langAlternates("/studio", "en"),
      ...(STUDIO_EN_READY ? {} : { robots: { index: false, follow: false } }),
    };
  return {
    title: "Lenslie Studio – umowy i klienci dla fotografa",
    description:
      "Umowy podpisywane palcem na telefonie, zadatki, ankiety dla par, kalendarz zleceń, faktury z KSeF, bony podarunkowe, ekipa i wydanie zdjęć – w jednym panelu z galeriami. Za darmo dla pierwszych 100 fotografów.",
    alternates: STUDIO_EN_READY ? langAlternates("/studio", "pl") : { canonical: "/studio" },
  };
}

type L = [string, string];
// Przebieg zlecenia – od zapytania do wydania zdjęć
const FLOW: [L, L][] = [
  [["Umowa", "Contract"], ["Wysyłasz link, para podpisuje palcem", "Send a link, clients sign with a finger"]],
  [["Zadatek", "Deposit"], ["Kod QR do przelewu, wpłata odhaczona", "Bank details shown, payment ticked off"]],
  [["Ankieta", "Questionnaire"], ["Plan dnia, adresy i ważne osoby", "Timeline, addresses and key people"]],
  [["Dzień zdjęć", "The day"], ["Kalendarz i ekipa z harmonogramem", "Calendar and crew with the timeline"]],
  [["Faktura", "Payments"], ["Wystawiona i wysłana do KSeF", "Every payment recorded and confirmed"]],
  [["Wydanie", "Delivery"], ["Galeria Lenslie wysłana parze", "Lenslie gallery sent to your clients"]],
];

type Row = { kind: StudioMockKind; kicker: L; title: L; text: L; points: L[]; plOnly?: boolean };
const ROWS: Row[] = [
  {
    kind: "contract",
    kicker: ["Umowy online", "Online contracts"],
    title: ["Umowa podpisana jeszcze tego samego wieczoru", "Contracts signed the very same evening"],
    text: [
      "Bez drukowania, skanów i wysyłania PDF-ów tam i z powrotem. Para dostaje link, czyta umowę na telefonie i podpisuje palcem. Ty od razu widzisz podpis, a oboje dostajecie kopię mailem.",
      "No printing, scanning or sending PDFs back and forth. Your clients get a link, read the contract on their phone and sign with a finger. You see the signature straight away, and you both get a copy by e-mail.",
    ],
    points: [
      ["Własne wzory umów – na zdjęcia, film albo jedno i drugie", "Your own contract templates – for photos, video or both"],
      ["Dane pary, termin i cena wstawiają się same", "Clients' names, date and price are filled in automatically"],
      ["Zgoda na portfolio zaznaczana przy podpisie", "Portfolio consent ticked when signing"],
      ["Umowy podpisane wcześniej na papierze też dodasz", "Add contracts signed earlier on paper too"],
    ],
  },
  {
    kind: "deposit",
    kicker: ["Zadatki i wpłaty", "Deposits & payments"],
    title: ["Wiesz, kto zapłacił – bez przeglądania wyciągów", "Know who's paid – without checking bank statements"],
    text: [
      "Po podpisaniu para widzi dane do przelewu i kod QR, który wypełnia przelew w aplikacji banku. Pieniądze trafiają prosto na Twoje konto, a Ty jednym kliknięciem odhaczasz wpłatę i wysyłasz potwierdzenie.",
      "After signing, your clients see your payment details. The money goes straight to your account, and you tick off each payment with one click and send a confirmation.",
    ],
    points: [
      ["Zadatek, dopłata i każda kolejna wpłata w jednym miejscu", "Deposit, balance and every payment in one place"],
      ["Para zawsze widzi, ile zostało do zapłaty", "Your clients always see what's left to pay"],
      ["Potwierdzenie wpłaty mailem – jednym kliknięciem", "Payment confirmation by e-mail – in one click"],
      ["Lenslie nie pobiera prowizji od Twoich wpłat", "Lenslie takes no commission on your payments"],
    ],
  },
  {
    kind: "survey",
    kicker: ["Ankieta dla pary", "Client questionnaire"],
    title: ["Wszystko o dniu ślubu – zanim zapytasz", "Everything about the day – before you ask"],
    text: [
      "Para wypełnia ankietę w swoim tempie: plan dnia, adresy przygotowań, kościoła i sali, ważne osoby i życzenia co do zdjęć. Wszystko zapisuje się samo, a 30 dni przed uroczystością dostają przypomnienie, jeśli czegoś brakuje.",
      "Your clients fill in the questionnaire at their own pace: timeline, addresses for prep, ceremony and reception, key people and photo wishes. Everything saves automatically, and they get a reminder 30 days before the event if something's missing.",
    ],
    points: [
      ["Pytania dopasowane do ślubu, chrzcin, komunii, osiemnastki i sesji", "Questions tailored to weddings, christenings, milestone birthdays and shoots"],
      ["Harmonogram trafia prosto do maila dla ekipy", "The timeline goes straight into the e-mail for your crew"],
      ["Widzisz postęp wypełniania w karcie klienta", "See their progress on the client page"],
    ],
  },
  {
    kind: "calendar",
    kicker: ["Klienci i kalendarz", "Clients & calendar"],
    title: ["Wszystkie zlecenia w jednym kalendarzu", "All your jobs in one calendar"],
    text: [
      "Najbliższe zlecenia zawsze na górze, minione niżej. Widzisz wolne terminy, kilka zleceń w jeden dzień i status każdej umowy. Kalendarz zsynchronizujesz z telefonem, więc terminy masz zawsze przy sobie.",
      "Upcoming jobs always on top, past ones below. See free dates, several jobs on one day and the status of every contract. Sync the calendar with your phone and keep your dates with you.",
    ],
    points: [
      ["Status: szkic, wysłana, podpisana, opłacona", "Status: draft, sent, signed, paid"],
      ["Kalendarz w telefonie (Google, Apple, Outlook)", "Calendar on your phone (Google, Apple, Outlook)"],
      ["Karta klienta: umowa, wpłaty, ankieta i notatki razem", "Client page: contract, payments, questionnaire and notes together"],
    ],
  },
  {
    kind: "invoice",
    plOnly: true,
    kicker: ["Faktury z KSeF", ""],
    title: ["Faktura wystawiona z karty klienta", ""],
    text: [
      "Dane pary, kwoty i wpłacony zadatek są już w Studio, więc fakturę wystawiasz w kilka sekund i wysyłasz prosto do Krajowego Systemu e-Faktur. Bez przepisywania do osobnego programu.",
      "",
    ],
    points: [
      ["Zgodna z KSeF, z numerem nadanym przez system", ""],
      ["Rozliczenie zadatku na fakturze końcowej", ""],
      ["Wszystkie faktury w jednym zestawieniu", ""],
    ],
  },
  {
    kind: "voucher",
    kicker: ["Bony podarunkowe", "Gift vouchers"],
    title: ["Sprzedawaj sesje jako prezent", "Sell shoots as gifts"],
    text: [
      "Własna strona z bonami na sesje: klient wybiera bon i wpłaca pieniądze bezpośrednio na Twoje konto – przelewem albo BLIK-iem. Gdy potwierdzisz wpłatę, dostaje mailem elegancki bon do wydruku z unikalnym kodem.",
      "Your own voucher page: the buyer picks a voucher and pays you directly. Once you confirm the payment, they get an elegant printable voucher with a unique code by e-mail.",
    ],
    points: [
      ["Gotowa strona z bonami pod Twoją marką", "A ready-made voucher page under your brand"],
      ["Idealne na święta, Walentynki i Dzień Matki", "Perfect for Christmas, Valentine's and Mother's Day"],
      ["Bez prowizji – pieniądze od razu u Ciebie", "No commission – the money goes straight to you"],
    ],
  },
  {
    kind: "crew",
    kicker: ["Ekipa i zadania", "Crew & tasks"],
    title: ["Drugi fotograf wie wszystko bez telefonów", "Your second shooter knows everything – no phone calls"],
    text: [
      "Przypisujesz do zlecenia drugiego fotografa albo operatora, a on dostaje maila z godziną, adresami i planem dnia z ankiety. Do każdego zlecenia masz listę zadań – od spotkania przed ślubem po wysłanie galerii.",
      "Assign a second shooter or videographer to a job and they get an e-mail with the time, addresses and the timeline from the questionnaire. Every job has a task list – from the pre-wedding meeting to sending the gallery.",
    ],
    points: [
      ["Twoja ekipa z rolami i kontaktem", "Your crew with roles and contact details"],
      ["Mail do ekipy jednym kliknięciem", "E-mail your crew in one click"],
      ["Gotowa lista zadań do każdego zlecenia", "A ready-made task list for every job"],
    ],
  },
  {
    kind: "delivery",
    kicker: ["Dyski i wydanie zdjęć", "Disks & delivery"],
    title: ["Nie przegapisz terminu oddania zdjęć", "Never miss a delivery deadline"],
    text: [
      "Studio liczy dni do terminu z umowy i pokazuje, które zlecenia czekają najdłużej. Zapisujesz, na którym dysku leżą zdjęcia, a gotową galerię Lenslie wysyłasz parze prosto z karty klienta.",
      "Studio counts the days to the deadline in your contract and shows which jobs have waited longest. Note which disk the photos are on, and send the finished Lenslie gallery straight from the client page.",
    ],
    points: [
      ["Licznik dni do terminu wydania z umowy", "Countdown to the delivery date in your contract"],
      ["Wiesz, na którym dysku jest każda realizacja", "Know which disk every job is on"],
      ["Galeria i umowa w jednym miejscu dla pary", "Gallery and contract in one place for your clients"],
    ],
  },
];

const FAQ: [L, L][] = [
  [["Czy Lenslie Studio jest naprawdę darmowe?", "Is Lenslie Studio really free?"], ["Tak. W wersji beta Studio jest za darmo dla pierwszych 100 fotografów. Jeśli kiedyś będzie płatne, uprzedzimy Cię z dużym wyprzedzeniem.", "Yes. During the beta, Studio is free for the first 100 photographers. If it ever becomes paid, we'll let you know well in advance."]],
  [
    ["Co dostanę po zakończeniu bety?", "What do I get after the beta?"],
    [
      "Każdy, kto pomoże nam rozwijać Studio – korzysta z niego i pisze, czego brakuje – dostanie rok abonamentu za darmo. Najbardziej aktywnych nagrodzimy darmowym dostępem dożywotnio.",
      "Everyone who helps us develop Studio – uses it and tells us what's missing – gets a free year. The most active users get lifetime access.",
    ],
  ],
  [
    ["Kto ma dostęp do danych moich klientów?", "Who can access my clients' data?"],
    [
      "Tylko Ty. Nie widzi ich nikt inny – ani inni użytkownicy, ani zespół Lenslie. Studio dodatkowo zabezpieczasz kodem PIN albo Google Authenticator, a dane są przechowywane w Unii Europejskiej.",
      "Only you. Nobody else can see it – not other users and not the Lenslie team. You also protect Studio with a PIN or Google Authenticator, and the data is stored in the European Union.",
    ],
  ],
  [
    ["Czy podpis palcem na telefonie jest ważny?", "Is a finger signature on a phone valid?"],
    [
      "Umowa podpisana w Lenslie to umowa zawarta w formie dokumentowej: zapisujemy treść, podpis, datę i kontrolny skrót treści, a obie strony dostają kopię mailem. Dla umów z parami na usługi fotograficzne to w zupełności wystarcza.",
      "A contract signed in Lenslie is an electronic agreement: we store the text, signature, date and a checksum of the content, and both sides get a copy by e-mail. For most photography service contracts that's all you need – if your country has special rules, check with a local adviser.",
    ],
  ],
  [["Czy para musi zakładać konto?", "Do my clients need an account?"], ["Nie. Para dostaje link do swojej strony – tam podpisuje umowę, widzi płatności, wypełnia ankietę, a na końcu znajduje swoją galerię.", "No. Your clients get a link to their own page – they sign the contract there, see payments, fill in the questionnaire and finally find their gallery."]],
  [["Muszę używać galerii Lenslie, żeby korzystać ze Studio?", "Do I have to use Lenslie galleries to use Studio?"], ["Nie musisz, ale razem działa to najlepiej: gotową galerię wysyłasz parze prosto z karty klienta, a para ma umowę, płatności i zdjęcia w jednym miejscu.", "No, but they work best together: you send the finished gallery straight from the client page, and your clients have the contract, payments and photos in one place."]],
  [["Co, jeśli zajmę miejsce, ale nie zacznę korzystać?", "What if I take a seat but don't use it?"], ["Miejsce, w którym przez 30 dni nie pojawi się żaden klient, przechodzi na kolejną osobę z listy oczekujących. Uprzedzimy Cię tydzień wcześniej.", "A seat with no clients for 30 days goes to the next person on the waiting list. We'll warn you a week before."]],
];

export default async function StudioPage() {
  const lang = await getLang();
  const en = lang === "en";
  const t = (x: L) => (en ? x[1] : x[0]);
  const tt = (pl: string, e: string) => (en ? e : pl);
  const left = await seatsLeft().catch(() => STUDIO_SEATS);
  const pct = Math.round(((STUDIO_SEATS - left) / STUDIO_SEATS) * 100);
  const rows = ROWS.filter((r) => !(en && r.plOnly));
  const seats = (
    <div className="sj-seats st-seats">
      <div className="sj-bar">
        <span style={{ width: `${Math.min(100, Math.max(4, pct))}%` }} />
      </div>
      <p>
        {en ? (
          left > 0 ? (
            <>
              <b>{left}</b> of {STUDIO_SEATS} free seats left
            </>
          ) : (
            <>All seats are taken – join the waiting list</>
          )
        ) : left > 0 ? (
          <>
            Zostało <b>{left}</b> z {STUDIO_SEATS} darmowych miejsc
          </>
        ) : (
          <>Wszystkie miejsca zajęte – zapisz się na listę oczekujących</>
        )}
      </p>
    </div>
  );
  return (
    <div className="fs st-lp">
      <section className="fs-hero st-hero">
        <div className="fs-copy">
          <p className="fs-kicker">{tt("Nowość · beta za darmo", "New · free beta")}</p>
          <h1>
            {tt("Cała obsługa klienta.", "Everything for your clients.")}
            <br />
            <em>{tt("W jednym miejscu.", "In one place.")}</em>
          </h1>
          <p className="fs-lead">
            {tt(
              "Lenslie Studio prowadzi Twoje zlecenie od umowy do oddania zdjęć: podpis palcem na telefonie, zadatek, ankieta dla pary, kalendarz, ekipa i faktura z KSeF – w tym samym panelu, w którym oddajesz galerie.",
              "Lenslie Studio takes every job from contract to delivery: a finger signature on the phone, deposit, client questionnaire, calendar and crew – in the same dashboard where you deliver your galleries.",
            )}
          </p>
          {seats}
          <div className="fs-ctas">
            <Link href="/rejestracja" className="btn btn-dark">
              {tt("Zajmij darmowe miejsce", "Claim your free seat")}
            </Link>
            <Link href="/logowanie" className="fs-link">
              {tt("Mam konto – zaloguj się", "I have an account – log in")}
            </Link>
          </div>
        </div>
        <div className="st-visual">
          <StudioMock kind="hero" lang={lang} />
        </div>
      </section>

      <TutorialVideo pair={{ pl: "pl6", en: "en6" }} lang={lang} />
      <TutorialVideo pair={{ pl: "pl7", en: "en7" }} lang={lang} />

      <section className="st-flow">
        <p className="fs-label">{tt("Jedno zlecenie, od początku do końca", "One job, from start to finish")}</p>
        <ol>
          {FLOW.map(([h, p], i) => (
            <li key={h[0]}>
              <span>{i + 1}</span>
              <b>{t(h)}</b>
              <small>{t(p)}</small>
            </li>
          ))}
        </ol>
      </section>

      {rows.map((r, i) => (
        <section key={r.kind} className={`st-frow${i % 2 ? " flip" : ""}`}>
          <div className="st-row-vis">
            <StudioMock kind={r.kind} lang={lang} />
          </div>
          <div className="st-row-copy">
            <p className="st-k">{t(r.kicker)}</p>
            <h2>{t(r.title)}</h2>
            <p>{t(r.text)}</p>
            <ul className="fs-list">
              {r.points.map((x) => (
                <li key={x[0]}>{t(x)}</li>
              ))}
            </ul>
          </div>
        </section>
      ))}

      <section className="fs-privacy">
        <h2>{tt("Dane Twoich klientów widzisz tylko Ty", "Only you can see your clients' data")}</h2>
        <div className="fs-privacy-grid">
          <p>
            <strong>{tt("Tylko dla Ciebie", "Only for you")}</strong>{" "}
            {tt(
              "Nikt inny nie ma dostępu do umów, podpisów i danych par – ani inni użytkownicy, ani zespół Lenslie.",
              "Nobody else can access your contracts, signatures and client details – not other users and not the Lenslie team.",
            )}
          </p>
          <p>
            <strong>{tt("PIN albo Google Authenticator", "PIN or Google Authenticator")}</strong>{" "}
            {tt(
              "Studio otwiera się dopiero po podaniu kodu – nawet na odblokowanym telefonie czy komputerze.",
              "Studio only opens after you enter your code – even on an unlocked phone or computer.",
            )}
          </p>
          <p>
            <strong>{tt("Serwery w Unii Europejskiej", "Servers in the European Union")}</strong>{" "}
            {tt(
              "Dane przechowujemy w UE, nie sprzedajemy ich i nie wysyłamy Twoim klientom żadnych reklam.",
              "We store data in the EU, never sell it and never send your clients any advertising.",
            )}
          </p>
        </div>
      </section>

      <section className="st-beta">
        <div>
          <p className="st-k">{tt("Beta tworzona z fotografami", "A beta built with photographers")}</p>
          <h2>{tt("Pomóż nam rozwijać Studio – i zyskaj", "Help us build Studio – and get rewarded")}</h2>
          <p>
            {tt(
              "Studio budujemy razem z fotografami. W panelu jest przycisk „Czego brakuje Ci w Studio?” – każda wiadomość trafia prosto do zespołu.",
              "We're building Studio together with photographers. In the dashboard there's a “What's missing in Studio?” button – every message goes straight to the team.",
            )}
          </p>
        </div>
        <ul>
          <li>
            <b>{tt("Za darmo", "Free")}</b>
            <span>{tt("przez cały okres beta", "for the whole beta")}</span>
          </li>
          <li>
            <b>{tt("Rok gratis", "A free year")}</b>
            <span>{tt("po becie dla każdego, kto pomoże", "after the beta for everyone who helps")}</span>
          </li>
          <li>
            <b>{tt("Dożywotnio", "For life")}</b>
            <span>{tt("dla najbardziej aktywnych", "for the most active users")}</span>
          </li>
        </ul>
      </section>

      <section className="st-faq">
        <p className="fs-label">{tt("Najczęstsze pytania", "Frequently asked questions")}</p>
        {FAQ.map(([q, a]) => (
          <details key={q[0]}>
            <summary>{t(q)}</summary>
            <p>{t(a)}</p>
          </details>
        ))}
      </section>

      <section className="fs-cta">
        <h2>{tt("Mniej papierów. Więcej fotografowania.", "Less paperwork. More photography.")}</h2>
        <p>{tt("Załóż konto, kliknij „Studio” w panelu i dodaj pierwszego klienta – zajmie Ci to minutę.", "Create an account, click “Studio” in your dashboard and add your first client – it takes a minute.")}</p>
        {seats}
        <div className="fs-ctas center">
          <Link href="/rejestracja" className="btn btn-dark">
            {tt("Zajmij darmowe miejsce", "Claim your free seat")}
          </Link>
        </div>
      </section>
    </div>
  );
}
