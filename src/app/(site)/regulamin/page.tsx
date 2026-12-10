import Link from "@/components/SiteLink";
import { langAlternates } from "@/lib/en-paths";
import { COMPANY } from "@/lib/company";

import { getLang } from "@/lib/lang-server";

export async function generateMetadata() {
  const en = (await getLang()) === "en";
  return {
    title: en ? "Terms of service – Lenslie" : "Regulamin – Lenslie",
    description: en
      ? "Lenslie terms of service: rules for using online client galleries, payments, gallery access periods and photo storage."
      : "Regulamin serwisu Lenslie: zasady korzystania z galerii zdjęć online dla klientów, płatności, okresy dostępu i przechowywanie zdjęć.",
    alternates: langAlternates("/regulamin", (en ? "en" : "pl")),
  };
}

function RegulaminPl() {
  return (
    <article className="legal">
      {COMPANY.draft && (
        <p className="legal-draft">Wersja robocza. Dokument zostanie sprawdzony przez prawnika przed uruchomieniem płatności.</p>
      )}
      <h1>Regulamin serwisu Lenslie</h1>
      <p className="legal-meta">Obowiązuje od: {COMPANY.effective}</p>

      <h2>§ 1. Postanowienia ogólne</h2>
      <ol>
        <li>
          Regulamin określa zasady korzystania z serwisu Lenslie dostępnego pod adresem lenslie.com (dalej: Serwis), służącego
          do przechowywania i udostępniania klientom galerii zdjęć.
        </li>
        <li>
          Serwis prowadzi {COMPANY.name}, {COMPANY.address}, NIP {COMPANY.nip}, REGON {COMPANY.regon}, e-mail: {COMPANY.email} (dalej: Usługodawca).
        </li>
        <li>
          Regulamin jest regulaminem świadczenia usług drogą elektroniczną w rozumieniu ustawy z dnia 18 lipca 2002 r. o
          świadczeniu usług drogą elektroniczną.
        </li>
      </ol>

      <h2>§ 2. Definicje</h2>
      <ul>
        <li><strong>Fotograf</strong> – osoba, która założyła Konto i tworzy Galerie.</li>
        <li><strong>Klient</strong> – osoba, której Fotograf udostępnia Galerię, oraz goście korzystający z linku dla gości.</li>
        <li><strong>Konto</strong> – indywidualny panel Fotografa w Serwisie.</li>
        <li><strong>Galeria</strong> – zbiór zdjęć udostępniany Klientowi pod osobnym adresem, opcjonalnie chroniony hasłem.</li>
        <li><strong>Pakiet</strong> – wybrany przez Fotografa limit miejsca i okres dostępu dla danej Galerii.</li>
      </ul>

      <h2>§ 3. Wymagania techniczne</h2>
      <p>
        Do korzystania z Serwisu potrzebne jest urządzenie z dostępem do internetu i aktualną przeglądarką (Chrome, Safari,
        Firefox, Edge) z włączoną obsługą JavaScript i plików cookie.
      </p>

      <h2>§ 4. Konto Fotografa</h2>
      <ol>
        <li>Założenie Konta wymaga podania adresu e-mail, hasła i akceptacji Regulaminu oraz Polityki prywatności.</li>
        <li>Fotograf odpowiada za poufność hasła i za działania wykonane z jego Konta.</li>
        <li>Fotograf może w każdej chwili usunąć Konto, pisząc na adres {COMPANY.email}.</li>
      </ol>

      <h2>§ 5. Galerie i Pakiety</h2>
      <ol>
        <li>
          Fotograf wybiera Pakiet dla każdej Galerii. Aktualne ceny, limity miejsca i okresy dostępu podane są w{" "}
          <Link href="/cennik">Cenniku</Link>. Ceny są cenami brutto.
        </li>
        <li>
          Do limitu Pakietu doliczana jest tolerancja 2%. Po jej przekroczeniu przesyłanie zdjęć jest wstrzymane do czasu
          wybrania większego Pakietu.
        </li>
        <li>Zmiana na większy Pakiet wymaga dopłaty różnicy w cenie. Data wygaśnięcia Galerii się nie zmienia.</li>
        <li>Fotograf może przedłużyć dostęp do Galerii przed jego wygaśnięciem lub po nim.</li>
        <li>
          Po wygaśnięciu dostępu Klient traci możliwość oglądania Galerii. Zdjęcia są przechowywane jeszcze 30 dni, po czym
          zostają trwale usunięte. Usługodawca wysyła przypomnienia na adres e-mail Fotografa przed wygaśnięciem i przed
          usunięciem.
        </li>
        <li>Fotograf powinien przechowywać własną kopię zdjęć. Serwis nie jest archiwum ani kopią zapasową.</li>
      </ol>

      <h2>§ 5a. Filmy w Galeriach</h2>
      <ol>
        <li>
          Fotograf może dodać do opublikowanej Galerii filmy. Oryginał jest przechowywany bez zmiany jakości i może być
          pobrany przez Klienta, a do oglądania Serwis przygotowuje automatycznie lżejszą wersję (do 1080p).
        </li>
        <li>
          W Galeriach z Pakietem utworzonych od 9 grudnia 2026 r., godz. 10:35, filmy są płatne osobno i nie zajmują miejsca Pakietu przeznaczonego
          na zdjęcia. Cena wynosi 1,50 zł brutto za każdy 1 GB filmu na 12 miesięcy (proporcjonalnie do czasu pozostałego do końca
          dostępu do Galerii, zaokrąglona w górę do pełnych złotych, co najmniej 2 zł) i jest pokazywana Fotografowi przed zapłatą. Przy przedłużeniu dostępu do takiej Galerii do ceny przedłużenia doliczana jest
          opłata za przechowanie filmów na kolejny okres.
        </li>
        <li>
          W Galeriach utworzonych wcześniej filmy pozostają w cenie Galerii, bez dodatkowych opłat: zajmują miejsce
          w Pakiecie razem ze zdjęciami i są przedłużane razem z Galerią. W abonamencie Pro filmy są w cenie, w ramach limitów
          abonamentu (§ 6e).
        </li>
        <li>W usłudze „Zdjęcia od gości” goście mogą przesyłać także filmy (do 4 GB każdy) w ramach opłaty za wydarzenie.</li>
      </ol>

      <h2>§ 6. Płatności</h2>
      <ol>
        <li>Opłata za Pakiet jest pobierana z góry, przy tworzeniu Galerii, zmianie Pakietu lub przedłużeniu dostępu.</li>
        <li>Płatności obsługuje zewnętrzny operator płatności PayPro S.A. (Przelewy24) z siedzibą w Poznaniu.</li>
        <li>Na życzenie Fotografa, zgłoszone przy płatności, wystawiana jest faktura wysyłana na adres e-mail Konta. Usługodawca korzysta ze zwolnienia z VAT na podstawie art. 113 ust. 1 ustawy o VAT, dlatego faktury wystawiane są bez VAT, a ceny są cenami końcowymi.</li>
        <li>
          Fotograf może doładować Saldo konta kwotą 30, 50, 100 lub 200 zł. Przy doładowaniu 200 zł Usługodawca dolicza
          10 zł bonusu. Ze Salda opłaca się Pakiety, ich zmianę i przedłużenie dostępu.
        </li>
        <li>Faktura za doładowanie Salda wystawiana jest przy wpłacie, na dane podane przez Fotografa.</li>
        <li>
          Fotograf może wykupić dodatek „Własna domena” (99 zł za 12 miesięcy, płatne z Salda), aby Galerie były dostępne
          pod jego subdomeną. Fotograf odpowiada za posiadanie domeny i ustawienie rekordu DNS. Po upływie opłaconego
          okresu Galerie są nadal dostępne pod adresem Serwisu.
        </li>
        <li>
          Saldo nie podlega oprocentowaniu i nie wygasa. Niewykorzystaną część Salda (bez bonusu) Usługodawca zwraca na
          wniosek Fotografa przesłany na adres {COMPANY.email}, w ciągu 14 dni, na rachunek, z którego dokonano wpłaty.
          Bonus nie podlega wypłacie.
        </li>
      </ol>

      <h2>§ 6a. Program poleceń</h2>
      <ol>
        <li>Fotograf może polecić Serwis innym osobom za pomocą indywidualnego linku z zakładki „Moje konto”.</li>
        <li>
          Gdy osoba, która założyła Konto z linku polecającego, wpłaci łącznie co najmniej 30 zł, Fotograf polecający i
          osoba polecona otrzymują po 20 zł bonusu na Saldo konta. Bonus przyznawany jest jednorazowo za każdą poleconą osobę.
        </li>
        <li>Bonus można wykorzystać wyłącznie na usługi Serwisu; nie podlega wypłacie ani zwrotowi.</li>
        <li>
          Zakładanie Kont w celu uzyskania bonusu (np. polecanie samego siebie) jest zabronione. Usługodawca może w takim
          przypadku anulować bonus.
        </li>
      </ol>

      <h2>§ 6b. Sprzedaż zdjęć w Galerii</h2>
      <ol>
        <li>
          Fotograf może włączyć w Galerii wybór i sprzedaż zdjęć: Klient wybiera zdjęcia objęte pakietem ustalonym z
          Fotografem, a za zdjęcia dodatkowe płaci według ceny ustalonej przez Fotografa.
        </li>
        <li>
          Płatności za zdjęcia Klient dokonuje bezpośrednio na rachunek bankowy lub numer telefonu BLIK wskazany przez
          Fotografa. Usługodawca nie przyjmuje tych płatności, nie pośredniczy w nich i nie pobiera od nich prowizji.
        </li>
        <li>
          Stroną umowy sprzedaży zdjęć jest wyłącznie Fotograf i Klient. Fotograf odpowiada za ustalenie ceny,
          potwierdzenie wpłaty, wystawienie dokumentu sprzedaży oraz rozliczenia podatkowe i reklamacje dotyczące zdjęć.
        </li>
      </ol>

      <h2>§ 6c. Zdjęcia od gości</h2>
      <ol>
        <li>
          Usługa „Zdjęcia od gości” pozwala gościom wydarzenia przesyłać zdjęcia przez link lub kod QR, bez zakładania
          konta. Opłata wynosi 99 zł brutto za wydarzenie i obejmuje 12 miesięcy przesyłania i oglądania zdjęć (do 30 GB),
          a następnie 30 dni na ich pobranie, po których zdjęcia są usuwane. Fotograf, który wykupił w Serwisie co najmniej
          jedną Galerię (Pakiet albo abonament Pro), korzysta z usługi bez opłaty; w takim przypadku bezpłatne są także
          Projektor albumów, „Znajdź siebie na zdjęciach” i motywy premium Galerii.
        </li>
        <li>
          Za treści przesłane przez gości odpowiada Fotograf, który utworzył wydarzenie. Fotograf może usuwać przesłane
          zdjęcia, a Usługodawca usuwa treści bezprawne po otrzymaniu zgłoszenia.
        </li>
      </ol>

      <h2>§ 6d. Dodatki</h2>
      <ol>
        <li>Motywy galerii premium kosztują 19 zł brutto za motyw, płatne jednorazowo; zakupiony motyw można używać we wszystkich Galeriach Konta.</li>
        <li>
          Strona portfolio kosztuje 24 zł brutto za miesiąc albo 240 zł brutto za 12 miesięcy, płatne z góry. Po końcu
          opłaconego okresu strona przestaje być widoczna. Fotograf odpowiada za treści i zdjęcia na stronie, w tym za zgody
          osób na nich widocznych.
        </li>
        <li>
          „Znajdź siebie na zdjęciach” kosztuje 5 zł brutto za Galerię, płatne jednorazowo. Fotograf, włączając funkcję,
          potwierdza, że ma podstawę prawną do przetwarzania danych biometrycznych osób na zdjęciach (np. ich zgodę) i że
          zostały one poinformowane o funkcji. Szczegóły w Polityce prywatności.
        </li>
      </ol>

      <h2>§ 6e. Abonament Pro</h2>
      <ol>
        <li>
          Abonament Pro daje miejsce na wszystkie Galerie i filmy Konta: 500 GB za 59 zł, 700 GB za 79 zł, 1000 GB za 99 zł albo
          2000 GB za 189 zł brutto miesięcznie; przy płatności za 12 miesięcy z góry – 708 zł, 948 zł, 1188 zł albo 2268 zł brutto.
          Pakiety dla filmowców: Pro Film 30 (500 GB, filmy do 30 godzin) za 129 zł i Pro Film 60 (1000 GB, filmy do 60 godzin)
          za 249 zł brutto miesięcznie; za 12 miesięcy z góry – 1548 zł albo 2988 zł brutto.
        </li>
        <li>
          Abonament opłaca się z góry za miesiąc albo rok. Nie odnawia się automatycznie – 7 dni przed końcem okresu wysyłamy
          przypomnienie e-mailem. Kolejny okres dolicza się do bieżącego.
        </li>
        <li>
          W trakcie abonamentu Fotograf publikuje Galerie bez opłat za Pakiety, a Galerie są dostępne dla Klientów do końca
          opłaconego okresu i jeszcze 30 dni po nim. W tym czasie można odnowić abonament; jeśli nie zostanie odnowiony, Galerie
          wygasają, a 30 dni później usuwamy je razem ze zdjęciami i filmami.
        </li>
        <li>
          Zdjęcia, filmy i wersje robocze Galerii w abonamencie zajmują wspólne miejsce. Łączna długość filmów jest ograniczona do
          5 godzin (500 GB), 8 godzin (700 GB), 10 godzin (1000 GB) albo 20 godzin (2000 GB). Po wykorzystaniu miejsca lub limitu
          filmów nie można dodawać plików do czasu zmiany abonamentu na większy albo usunięcia części Galerii lub filmów. Zmiana na większy pakiet w trakcie okresu
          wymaga dopłaty różnicy ceny za pozostałe dni; tańszy pakiet można wybrać po końcu okresu.
        </li>
        <li>
          W cenie abonamentu są dodatki z § 5a, § 6c i § 6d, Projektor albumów i własna domena – na czas trwania abonamentu i 30
          dni po nim. Wydruk albumów jest płatny osobno. Galerie opłacone wcześniej w Pakietach działają do swojej daty, chyba że
          Fotograf przeniesie je do abonamentu.
        </li>
      </ol>

      <h2>§ 6f. Lenslie Polecenia</h2>
      <ol>
        <li>
          Lenslie Polecenia to część Lenslie Studio, w której Fotografowie przekazują sobie zapytania klientów na terminy, których
          nie mogą przyjąć. Klient sam wpisuje dane i wyraża zgodę na przekazanie zapytania.
        </li>
        <li>
          Do jednego zapytania może zgłosić się najwyżej 3 Fotografów. Zgłaszając się („Biorę zlecenie”), Fotograf akceptuje, że
          jeśli podpisze z tym klientem umowę w ciągu 12 miesięcy od pierwszej wiadomości, zapłaci Usługodawcy prowizję 250 zł.
          Prowizję płaci się w Serwisie przyciskiem „Podpisaliśmy umowę” (z Salda albo przez bramkę płatności).
        </li>
        <li>
          Z prowizji 200 zł otrzymuje Fotograf, który polecił klienta („Środki z poleceń”), a 50 zł zatrzymuje Usługodawca.
          Środki z poleceń można przenieść do Salda albo wypłacić na rachunek bankowy – na podstawie faktury (Fotograf prowadzący
          działalność) albo rachunku. Wypłata następuje w ciągu 3 dni roboczych od zgłoszenia.
        </li>
        <li>
          Usługodawca może zapytać klienta, czy wybrał Fotografa z Poleceń. Jeśli klient wskaże Fotografa, który nie rozliczył
          prowizji, a Fotograf nie rozliczy jej w ciągu 14 dni od przypomnienia, Usługodawca może wstrzymać mu dostęp do Poleceń do
          czasu zapłaty.
        </li>
        <li>
          Dane kontaktowe klienta Fotograf otrzymuje tylko wtedy, gdy klient sam je pokaże. Fotograf może je wykorzystać wyłącznie
          w sprawie tego zlecenia; zakazane jest przesyłanie klientowi reklam niezwiązanych z zapytaniem.
        </li>
        <li>Na czas testów Lenslie Studio korzystanie z Poleceń nie wymaga opłaty abonamentowej.</li>
      </ol>

      <h2>§ 7. Treści i prawa autorskie</h2>
      <ol>
        <li>
          Prawa do zdjęć pozostają przy Fotografie lub osobach uprawnionych. Usługodawca nie nabywa żadnych praw do zdjęć i
          nie wykorzystuje ich w celach marketingowych.
        </li>
        <li>
          Fotograf oświadcza, że ma prawo do publikowania przesyłanych zdjęć, w tym zgody osób na nich widocznych, oraz do
          muzyki dodanej do pokazu slajdów.
        </li>
        <li>
          Zabronione jest przesyłanie treści bezprawnych. Usługodawca może zablokować Galerię po otrzymaniu wiarygodnej
          informacji o jej bezprawnym charakterze.
        </li>
      </ol>

      <h2>§ 8. Dane osobowe</h2>
      <ol>
        <li>
          Zasady przetwarzania danych Fotografów opisuje <Link href="/polityka-prywatnosci">Polityka prywatności</Link>.
        </li>
        <li>
          W zakresie zdjęć i danych Klientów (np. imię i e-mail podane przy wyborze ulubionych) administratorem danych jest
          Fotograf, a Usługodawca przetwarza je w jego imieniu jako podmiot przetwarzający. Postanowienia umowy powierzenia
          przetwarzania danych (art. 28 RODO) stanowią Załącznik nr 1 do Regulaminu.
        </li>
      </ol>

      <h2>§ 9. Reklamacje</h2>
      <ol>
        <li>Reklamacje można zgłaszać na adres {COMPANY.email}.</li>
        <li>Usługodawca odpowiada na reklamację w ciągu 14 dni.</li>
      </ol>

      <h2>§ 10. Odstąpienie od umowy</h2>
      <p>
        Fotograf będący konsumentem lub przedsiębiorcą na prawach konsumenta może odstąpić od umowy w ciągu 14 dni. Jeśli
        na jego wyraźne żądanie usługa została w pełni wykonana przed upływem tego terminu, prawo odstąpienia wygasa
        zgodnie z art. 38 ustawy o prawach konsumenta.
      </p>

      <h2>§ 11. Odpowiedzialność</h2>
      <ol>
        <li>Usługodawca dokłada starań, aby Serwis działał bez przerw, i informuje o planowanych pracach technicznych.</li>
        <li>
          Odpowiedzialność Usługodawcy wobec Fotografów będących przedsiębiorcami jest ograniczona do kwoty opłat
          wniesionych za daną Galerię.
        </li>
      </ol>

      <h2>§ 12. Postanowienia końcowe</h2>
      <ol>
        <li>Usługodawca może zmienić Regulamin z ważnych przyczyn, informując Fotografów e-mailem co najmniej 14 dni wcześniej.</li>
        <li>W sprawach nieuregulowanych stosuje się przepisy prawa polskiego.</li>
      </ol>

      <h2>Załącznik nr 1. Umowa powierzenia przetwarzania danych</h2>
      <ol>
        <li>Fotograf (administrator) powierza Usługodawcy (podmiotowi przetwarzającemu) przetwarzanie danych osobowych zawartych w zdjęciach oraz danych Klientów w zakresie niezbędnym do przechowywania i udostępniania Galerii.</li>
        <li>Usługodawca przetwarza dane wyłącznie na udokumentowane polecenie Fotografa, którym jest korzystanie z funkcji Serwisu, przez czas trwania umowy.</li>
        <li>Usługodawca zapewnia poufność danych, stosuje szyfrowanie połączeń, ograniczenie dostępu i hasła do Galerii oraz pomaga Fotografowi w realizacji praw osób, których dane dotyczą.</li>
        <li>Fotograf wyraża zgodę na korzystanie z podprzetwarzających: Cloudflare (przechowywanie zdjęć w UE), Supabase (baza danych w UE), Vercel (hosting), Resend (wysyłka e-maili).</li>
        <li>Po wygaśnięciu Galerii lub usunięciu Konta dane są usuwane zgodnie z § 5 ust. 5.</li>
        <li>Usługodawca niezwłocznie informuje Fotografa o naruszeniu ochrony danych dotyczącym jego Galerii.</li>
      </ol>
    </article>
  );
}

function TermsEn() {
  return (
    <article className="legal">
      <p className="legal-draft">
        English translation for information. In case of any discrepancy, the <strong>Polish version</strong> prevails.
      </p>
      <h1>Lenslie Terms of Service</h1>
      <p className="legal-meta">Effective from: 26 November 2026</p>

      <h2>§ 1. General provisions</h2>
      <ol>
        <li>These Terms set out the rules for using Lenslie, available at lenslie.com (the “Service”), used to store photo galleries and share them with clients.</li>
        <li>The Service is operated by {COMPANY.name}, {COMPANY.address}, Poland, VAT ID (NIP) {COMPANY.nip}, REGON {COMPANY.regon}, email: {COMPANY.email} (the “Provider”).</li>
        <li>These Terms are terms of providing electronic services within the meaning of the Polish Act of 18 July 2002 on providing services by electronic means.</li>
      </ol>

      <h2>§ 2. Definitions</h2>
      <ul>
        <li><strong>Photographer</strong> – a person who has created an Account and creates Galleries.</li>
        <li><strong>Client</strong> – a person to whom the Photographer shares a Gallery, and guests using a guest link.</li>
        <li><strong>Account</strong> – the Photographer’s individual dashboard in the Service.</li>
        <li><strong>Gallery</strong> – a set of photos shared with a Client at a separate address, optionally password protected.</li>
        <li><strong>Plan</strong> – the storage limit and access period chosen by the Photographer for a Gallery.</li>
      </ul>

      <h2>§ 3. Technical requirements</h2>
      <p>Using the Service requires an internet-connected device with an up-to-date browser (Chrome, Safari, Firefox, Edge) with JavaScript and cookies enabled.</p>

      <h2>§ 4. Photographer’s Account</h2>
      <ol>
        <li>Creating an Account requires an email address, a password and acceptance of these Terms and the Privacy Policy.</li>
        <li>The Photographer is responsible for keeping the password confidential and for actions performed from the Account.</li>
        <li>The Photographer may delete the Account at any time by writing to {COMPANY.email}.</li>
      </ol>

      <h2>§ 5. Galleries and Plans</h2>
      <ol>
        <li>The Photographer chooses a Plan for each Gallery. Current prices, storage limits and access periods are listed on the <Link href="/cennik">Pricing</Link> page. Prices are final prices shown in the currency of the Photographer’s country – euro (EUR), US dollars (USD – also shown in Canada, Australia and New Zealand), British pounds (GBP) or Polish złoty (PLN). The Provider is exempt from VAT under Art. 113(1) of the Polish VAT Act, so no VAT is added to the prices.</li>
        <li>A 2% tolerance is added to the Plan limit. Once exceeded, uploading is paused until a bigger Plan is chosen.</li>
        <li>Upgrading to a bigger Plan requires paying the price difference. The Gallery expiry date does not change.</li>
        <li>The Photographer may extend access to a Gallery before or after it expires.</li>
        <li>After access expires, the Client can no longer view the Gallery. Photos are kept for another 30 days and then permanently deleted. The Provider sends reminders to the Photographer’s email before expiry and before deletion.</li>
        <li>Unpublished gallery drafts are deleted 7 days after creation (20 days for drafts created before 6 December 2026), with reminders sent after 5 days (10 days) and one day before deletion.</li>
        <li>The Photographer should keep their own copy of the photos. The Service is not an archive or a backup.</li>
      </ol>

      <h2>§ 5a. Videos in Galleries</h2>
      <ol>
        <li>The Photographer may add videos to a published Gallery. The original is stored without any change in quality and can be downloaded by the Client; for viewing, the Service automatically prepares a lighter version (up to 1080p).</li>
        <li>In Galleries with a Plan created on or after 9 December 2026, 10:35 CET, videos are paid separately and do not use the Plan's photo storage. The price is PLN 1.50 gross per 1 GB of video for 12 months (pro rata to the time left until the Gallery access ends, rounded up to whole złoty, at least PLN 2) and is shown to the Photographer before payment. When access to such a Gallery is extended, a fee for storing the videos for the next period is added to the extension price.</li>
        <li>In Galleries created earlier, videos remain included in the Gallery price at no extra cost: they use the Plan's storage together with photos and are extended with the Gallery. With a Pro subscription videos are included within the subscription limits.</li>
        <li>In the “Guest uploads” service guests may also upload videos (up to 4 GB each) within the event fee.</li>
      </ol>

      <h2>§ 6. Payments</h2>
      <ol>
        <li>Plan fees are charged in advance, when publishing a Gallery, changing a Plan or extending access.</li>
        <li>Card payments (card, Apple Pay, Google Pay and other methods shown at checkout) are processed by Stripe Payments Europe, Ltd., Dublin, Ireland. Payments in PLN may also be processed by PayPro S.A. (Przelewy24), Poznań, Poland.</li>
        <li>At the Photographer’s request made during payment, an invoice is issued and sent to the Account email. Invoices are issued without VAT because the Provider is VAT-exempt (Art. 113(1) of the Polish VAT Act).</li>
        <li>The Photographer may top up the Account balance in their currency with 10, 30, 50 or 100 (a top-up of 100 includes a bonus of 5), or – for a balance in PLN – with PLN 30, 50, 100 or 200 (a top-up of PLN 200 includes a PLN 10 bonus). The balance can be used to pay for Plans, upgrades, extensions, the Pro subscription and add-ons. Balances in different currencies are kept separately.</li>
        <li>An invoice for a balance top-up is issued at the time of payment, using the details provided by the Photographer.</li>
        <li>The Photographer may purchase the “Custom domain” add-on (at the price shown on the Pricing page, per 12 months) so that Galleries are available under their subdomain. The Photographer is responsible for owning the domain and setting the DNS record. After the paid period ends, Galleries remain available at the Service address.</li>
        <li>The balance bears no interest and does not expire. The unused part of the balance (excluding bonuses) is refunded at the Photographer’s request sent to {COMPANY.email}, within 14 days, to the account the payment was made from. Bonuses are not refundable.</li>
      </ol>

      <h2>§ 6a. Referral programme</h2>
      <ol>
        <li>The Photographer may recommend the Service using a personal link from “My account”.</li>
        <li>The referral programme applies to Accounts with a balance in PLN. When a person who signed up using the referral link has paid a total of at least PLN 30, both the referring Photographer and the referred person receive a PLN 20 bonus to their balance, once per referred person.</li>
        <li>For Accounts that pay by card (without a balance in PLN), when the referred person pays for their first Gallery, both the referring Photographer and the referred person receive one free Gallery – a Small or Medium Plan for up to 12 months – once per referred person. The free Gallery is used automatically the next time such a Gallery is published and cannot be exchanged for money.</li>
        <li>Bonuses can only be used for the Service; they cannot be withdrawn or refunded.</li>
        <li>Creating Accounts to obtain bonuses (e.g. referring yourself) is prohibited; the Provider may cancel such bonuses.</li>
      </ol>

      <h2>§ 6b. Photo sales in Galleries</h2>
      <ol>
        <li>The Photographer may turn on photo selection and sales in a Gallery: the Client chooses the photos included in the package agreed with the Photographer and pays the Photographer’s price for extra photos.</li>
        <li>The Client pays for photos directly to the Photographer – by bank transfer or PayPal using the details provided by the Photographer (the Provider does not receive or intermediate these payments and charges no commission on them), or by card in the Gallery, if the Photographer has connected their own Stripe account.</li>
        <li>Card payments for photos are processed by Stripe on behalf of the Photographer and paid out to the Photographer’s Stripe account. The Photographer is the seller of the photos to the Client. The Provider keeps a fee of 5% of each card payment, but not less than 0.30 in the payment currency, which includes card processing costs; with an active Pro subscription the Provider keeps only the card processing cost (approx. 3% + 0.30 in the payment currency), never more than the standard fee. After a successful card payment, the ordered photos are made available to the Client automatically.</li>
        <li>The photo sale agreement is concluded solely between the Photographer and the Client. The Photographer is responsible for pricing, confirming payments, issuing sales documents, taxes and complaints concerning the photos.</li>
      </ol>

      <h2>§ 6c. Guest uploads</h2>
      <ol>
        <li>The “Guest uploads” service lets event guests upload photos via a link or QR code without an account. The fee per event is shown on the Pricing page and covers 12 months of uploading and viewing (up to 30 GB), followed by 30 days to download the photos, after which they are deleted. A Photographer who has bought at least one Gallery in the Service (a Plan or a Pro subscription) uses this service free of charge; in that case the Album designer, “Find yourself in the photos” and premium Gallery themes are free as well.</li>
        <li>The Photographer who created the event is responsible for content uploaded by guests. The Photographer can delete uploaded photos, and the Provider removes unlawful content upon notice.</li>
      </ol>

      <h2>§ 6d. Add-ons</h2>
      <ol>
        <li>Premium gallery themes are paid once per theme, at the price shown in the Service; a purchased theme can be used in all Galleries of the Account.</li>
        <li>The portfolio website is paid in advance per month or for 12 months, at the price shown in the Service. When the paid period ends, the website is no longer visible. The Photographer is responsible for the content and photos on the website, including the consent of the people in them.</li>
        <li>“Find yourself in the photos” is paid once per Gallery, at the price shown in the Service. By turning it on, the Photographer confirms they have a legal basis to process biometric data of the people in the photos (e.g. their consent) and that they have been informed. See the Privacy policy for details.</li>
      </ol>

      <h2>§ 6e. Pro subscription</h2>
      <ol>
        <li>The Pro subscription provides storage for all Galleries and videos of the Account: 500 GB, 700 GB, 1000 GB or 2000 GB, and filmmaker plans Pro Film 30 (500 GB, videos up to 30 hours) and Pro Film 60 (1000 GB, videos up to 60 hours). Monthly and yearly prices are listed on the Pricing page.</li>
        <li>The subscription is paid in advance for a month or a year. It does not renew automatically – we send an e-mail reminder 7 days before the period ends. A new period is added to the current one.</li>
        <li>During the subscription the Photographer publishes Galleries without Plan fees, and Galleries are available to Clients until the end of the paid period and for 30 days after it. The subscription can be renewed during that time; if it is not, the Galleries expire and 30 days later we delete them together with their photos and videos.</li>
        <li>Photos, videos and draft Galleries in the subscription share one storage pool. The total length of videos is limited to 5 hours (500 GB), 8 hours (700 GB), 10 hours (1000 GB) or 20 hours (2000 GB). Once the storage or video limit is reached, no files can be added until the subscription is upgraded or some Galleries or videos are deleted. Upgrading during a period requires paying the price difference for the remaining days; a cheaper plan can be chosen after the period ends.</li>
        <li>The add-ons in § 5a, § 6c and § 6d, the Album designer and the custom domain are included for the duration of the subscription and 30 days after it. Printed albums are paid separately. Galleries paid earlier under Plans keep their own dates unless the Photographer moves them into the subscription.</li>
      </ol>

      <h2>§ 6f. Lenslie Referrals</h2>
      <p>
        Lenslie Referrals (part of Lenslie Studio) lets Photographers pass on client enquiries for dates they cannot take; the client
        enters their own details and consents. Up to 3 Photographers may respond to one enquiry. By responding, a Photographer agrees
        to pay a PLN 250 commission if they sign a contract with that client within 12 months; PLN 200 goes to the referring
        Photographer (withdrawable to a bank account against an invoice or bill, or movable to the Balance) and PLN 50 to the Service
        Provider. The Service Provider may ask the client whether they chose a Photographer and may suspend access to Referrals for
        unpaid commissions. Client contact details may be used only for the enquiry concerned.
      </p>

      <h2>§ 7. Content and copyright</h2>
      <ol>
        <li>Rights to the photos remain with the Photographer or other right holders. The Provider acquires no rights to the photos and does not use them for marketing.</li>
        <li>The Photographer confirms they have the right to publish the uploaded photos, including consent of the people shown, and to any music added to slideshows.</li>
        <li>Uploading unlawful content is prohibited. The Provider may block a Gallery after receiving credible information that it is unlawful.</li>
      </ol>

      <h2>§ 8. Personal data</h2>
      <ol>
        <li>The processing of Photographers’ data is described in the <Link href="/polityka-prywatnosci">Privacy Policy</Link>.</li>
        <li>For photos and Clients’ data (e.g. name and email given when choosing favourites), the Photographer is the controller and the Provider processes the data on the Photographer’s behalf as a processor. The data processing provisions (Art. 28 GDPR) are set out in Annex 1.</li>
      </ol>

      <h2>§ 9. Complaints</h2>
      <ol>
        <li>Complaints can be sent to {COMPANY.email}.</li>
        <li>The Provider responds to complaints within 14 days.</li>
      </ol>

      <h2>§ 10. Right of withdrawal</h2>
      <p>A Photographer who is a consumer (or a sole trader with consumer rights) may withdraw from the contract within 14 days. If, at their express request, the service has been fully performed before that period ends, the right of withdrawal expires in accordance with Art. 38 of the Polish Consumer Rights Act.</p>

      <h2>§ 11. Liability</h2>
      <ol>
        <li>The Provider makes every effort to keep the Service running without interruption and announces planned maintenance.</li>
        <li>The Provider’s liability towards business Photographers is limited to the fees paid for the Gallery concerned.</li>
      </ol>

      <h2>§ 12. Final provisions</h2>
      <ol>
        <li>The Provider may amend these Terms for important reasons, notifying Photographers by email at least 14 days in advance.</li>
        <li>Matters not covered by these Terms are governed by Polish law. This does not deprive consumers of the protection granted by the mandatory laws of their country of residence.</li>
      </ol>

      <h2>Annex 1. Data processing agreement</h2>
      <ol>
        <li>The Photographer (controller) entrusts the Provider (processor) with processing personal data contained in photos and Clients’ data to the extent necessary to store and share Galleries.</li>
        <li>The Provider processes data only on the Photographer’s documented instructions, i.e. by the use of the Service’s features, for the duration of the contract.</li>
        <li>The Provider ensures confidentiality, uses encrypted connections, access restrictions and gallery passwords, and helps the Photographer fulfil data subjects’ rights.</li>
        <li>The Photographer agrees to the use of sub-processors: Cloudflare (photo storage in the EU), Supabase (database in the EU), Vercel (hosting), Resend (email delivery), PayPro S.A. (payments).</li>
        <li>After a Gallery expires or the Account is deleted, the data is deleted in accordance with § 5.</li>
        <li>The Provider informs the Photographer without undue delay of any personal data breach affecting their Galleries.</li>
      </ol>
    </article>
  );
}

export default async function Regulamin() {
  return (await getLang()) === "en" ? <TermsEn /> : <RegulaminPl />;
}
