import { COMPANY } from "@/lib/company";
import { langAlternates } from "@/lib/en-paths";

import { getLang } from "@/lib/lang-server";

export async function generateMetadata() {
  const en = (await getLang()) === "en";
  return {
    title: en ? "Privacy policy – Lenslie" : "Polityka prywatności – Lenslie",
    description: en
      ? "How Lenslie processes personal data of photographers and their clients, where photos are stored and what rights you have."
      : "Jak Lenslie przetwarza dane osobowe fotografów i ich klientów, gdzie przechowywane są zdjęcia i jakie masz prawa.",
    alternates: langAlternates("/polityka-prywatnosci", (en ? "en" : "pl")),
  };
}

function PolitykaPl() {
  return (
    <article className="legal">
      {COMPANY.draft && (
        <p className="legal-draft">Wersja robocza. Dokument zostanie sprawdzony przez prawnika przed uruchomieniem płatności.</p>
      )}
      <h1>Polityka prywatności</h1>
      <p className="legal-meta">Obowiązuje od: {COMPANY.effective} · ostatnia zmiana: 6 grudnia 2026 (Lenslie Polecenia)</p>

      <h2>1. Administrator danych</h2>
      <p>
        Administratorem danych Fotografów korzystających z Lenslie jest {COMPANY.name}, {COMPANY.address}, NIP{" "}
        {COMPANY.nip}. Kontakt w sprawach danych osobowych: {COMPANY.email}.
      </p>
      <p>
        Zdjęcia w galeriach oraz dane Klientów (np. imię i e-mail podane przy wyborze ulubionych zdjęć) przetwarzamy w
        imieniu Fotografa, który jest ich administratorem. W tych sprawach Klient powinien kontaktować się z Fotografem.
      </p>

      <h2>2. Jakie dane przetwarzamy i po co</h2>
      <ul>
        <li>
          <strong>Konto Fotografa</strong>: e-mail, hasło (w postaci zaszyfrowanej), nazwa studia, logo – w celu świadczenia
          usługi (art. 6 ust. 1 lit. b RODO).
        </li>
        <li>
          <strong>Płatności i faktury</strong>: dane do rozliczeń – w celu wypełnienia obowiązków podatkowych (art. 6 ust. 1
          lit. c RODO).
        </li>
        <li>
          <strong>Statystyki galerii</strong>: liczba otwarć i pobrań, bez identyfikowania osób – w celu pokazania ich
          Fotografowi (art. 6 ust. 1 lit. f RODO).
        </li>
        <li>
          <strong>Wiadomości e-mail</strong>: przypomnienia o wygasaniu galerii i powiadomienia o wyborach Klientów – jako
          część usługi.
        </li>
        <li>
          <strong>Nowości i promocje mailem</strong>: e-mail Fotografa – tylko gdy wyrazi zgodę przy rejestracji albo w ustawieniach konta
          (art. 6 ust. 1 lit. a RODO). Zgodę można w każdej chwili wycofać w ustawieniach konta albo linkiem „wypisz się” w każdej wiadomości.
        </li>
        <li>
          <strong>Zamówienia odbitek</strong>: imię i nazwisko, telefon, e-mail i adres dostawy lub paczkomat zamawiającego oraz wybrane
          zdjęcia – w celu wykonania zamówienia (art. 6 ust. 1 lit. b RODO). Gdy odbitki drukuje Lenslie, jesteśmy administratorem tych danych
          i przekazujemy zdjęcia laboratorium fotograficznemu, a dane do wysyłki firmie InPost. Gdy odbitki sprzedaje Fotograf, administratorem
          danych zamawiającego jest Fotograf, a Lenslie przetwarza je w jego imieniu.
        </li>
      </ul>

      <h2>3. Jak długo przechowujemy dane</h2>
      <ul>
        <li>Zdjęcia: do 30 dni po wygaśnięciu dostępu do galerii, potem są trwale usuwane.</li>
        <li>Dane Konta: do czasu usunięcia Konta.</li>
        <li>Dane rozliczeniowe i zamówienia odbitek: przez okres wymagany przepisami podatkowymi (5 lat).</li>
        <li>Zgoda na nowości: do jej wycofania.</li>
        <li>Statystyki: do 90 dni w widoku panelu, usuwane razem z galerią.</li>
      </ul>

      <h2>4. Komu powierzamy dane</h2>
      <p>Korzystamy ze sprawdzonych dostawców, z którymi mamy umowy powierzenia danych:</p>
      <ul>
        <li>Cloudflare – przechowywanie zdjęć (magazyn R2 w Unii Europejskiej),</li>
        <li>Supabase – konta i baza danych (serwery w Unii Europejskiej, Irlandia),</li>
        <li>Vercel – hosting strony,</li>
        <li>Resend – wysyłka wiadomości e-mail,</li>
        <li>laboratorium fotograficzne i InPost – druk i wysyłka odbitek zamówionych przez Lenslie,</li>
        <li>PayPro S.A. (Przelewy24) – obsługa płatności.</li>
      </ul>
      <p>
        Część dostawców ma siedzibę w USA. Przekazanie danych odbywa się na podstawie standardowych klauzul umownych lub
        programu EU-US Data Privacy Framework.
      </p>

      <h2>4a. Wyszukiwanie twarzy („Znajdź siebie na zdjęciach”)</h2>
      <p>
        Jeśli fotograf włączy tę funkcję w galerii, w przeglądarce fotografa tworzone są liczbowe opisy twarzy widocznych
        na zdjęciach (bez wycinania ani zapisywania samych twarzy). Opisy są przechowywane na serwerze razem z galerią i
        usuwane wraz z nią albo po wyłączeniu funkcji. Selfie osoby wyszukującej jest analizowane wyłącznie w jej
        przeglądarce i nie jest wysyłane; do porównania trafia tylko liczbowy opis, który nie jest zapisywany. Za podstawę
        prawną przetwarzania danych osób na zdjęciach (np. ich zgodę) odpowiada fotograf; Lenslie działa jako podmiot
        przetwarzający. Biblioteka i modele rozpoznawania są pobierane z serwerów jsDelivr.
      </p>

      <h2>4b. Asystent AI (czat)</h2>
      <p>
        Na stronie i w panelu fotografa działa czat „Asystent Lenslie”. Odpowiedzi tworzy model AI firmy Anthropic (Claude),
        do którego przekazujemy treść pytań, a w panelu – także podstawowe informacje o galeriach zalogowanego fotografa
        (tytuły, stan publikacji, daty dostępu; bez haseł i zdjęć). Rozmowy nie służą do trenowania modeli i nie zapisujemy
        ich na stałe – przechowujemy jedynie liczbę pytań w danym dniu (anonimowo), aby stosować dzienny limit. Jeśli
        klikniesz „Porozmawiaj z człowiekiem” i podasz e-mail, rozmowa i adres trafiają mailem do administratora, który
        odpowie na Twoje pytanie.
      </p>

      <h2>4c. Lenslie Studio (umowy, ankiety, wpłaty)</h2>
      <p>
        W Lenslie Studio Fotograf albo studio fotograficzne zapisuje dane swoich klientów: imiona i nazwiska, e-mail, telefon,
        termin i miejsce uroczystości, treść umowy, podpis złożony palcem lub myszką, odpowiedzi z ankiety, wpłaty oraz notatki.
        Administratorem tych danych jest Fotograf, a Lenslie przetwarza je wyłącznie w jego imieniu i na jego polecenie.
      </p>
      <ul>
        <li>
          <strong>Dostęp do danych ma tylko Fotograf (studio fotograficzne).</strong> Nikt inny ich nie widzi – ani inni
          użytkownicy Lenslie, ani zespół Lenslie: panel administratora nie pokazuje danych klientów ze Studio. Studio można
          dodatkowo zabezpieczyć kodem PIN.
        </li>
        <li>
          Para widzi tylko swoją umowę, ankietę i wpłaty – pod indywidualnym linkiem, który dostaje od Fotografa.
        </li>
        <li>
          Osoby z ekipy (np. drugi fotograf, operator) dostają informacje o zleceniu tylko wtedy, gdy Fotograf sam im je wyśle.
        </li>
        <li>
          Danych nie sprzedajemy, nie wykorzystujemy do reklamy ani do trenowania modeli AI. Lenslie nie wysyła klientom
          Fotografa żadnych wiadomości marketingowych.
        </li>
        <li>
          Do danych sięgamy wyłącznie technicznie, gdy jest to konieczne do usunięcia awarii na prośbę Fotografa, albo gdy
          wymaga tego prawo.
        </li>
        <li>
          Dane są przechowywane w Unii Europejskiej (Cloudflare R2) do czasu ich usunięcia przez Fotografa albo usunięcia Konta.
        </li>
      </ul>

      <h2>4d. Lenslie Polecenia (klienci na zajęte terminy)</h2>
      <p>
        Gdy fotograf ma zajęty termin, może przekazać osobie pytającej link do Lenslie Polecenia. Osoba ta sama wpisuje swoje dane
        (imię lub imiona, e-mail, opcjonalnie telefon), termin, miejscowość, rodzaj wydarzenia i krótki opis, i wyraża zgodę na
        przekazanie zapytania fotografom. Administratorem tych danych jest Lenslie, a podstawą przetwarzania – zgoda (art. 6 ust. 1
        lit. a RODO).
      </p>
      <ul>
        <li>
          Fotografowie korzystający z Lenslie Studio widzą zapytanie <strong>bez danych kontaktowych</strong> (termin, miejscowość,
          rodzaj wydarzenia, budżet, opis). Napisać na czacie może najwyżej 3 fotografów.
        </li>
        <li>
          Telefon i e-mail widzi wyłącznie fotograf, któremu osoba sama je pokaże przyciskiem na czacie. Od tej chwili ten fotograf
          jest odrębnym administratorem tych danych.
        </li>
        <li>
          Lenslie wysyła wiadomości tylko w sprawie zgłoszenia: powiadomienia o odpowiedziach fotografów oraz krótką ankietę, czy
          udało się wybrać fotografa (służy rozliczeniu prowizji między fotografami). Nie wysyłamy reklam.
        </li>
        <li>
          Zgodę można wycofać w każdej chwili przyciskiem „Wycofaj zgłoszenie” – usuwamy wtedy dane kontaktowe i rozmowy. Najpóźniej
          180 dni po terminie wydarzenia dane kontaktowe i rozmowy usuwamy automatycznie.
        </li>
        <li>Do ustalenia odległości używamy nazwy miejscowości (mapa OpenStreetMap); nie zbieramy dokładnej lokalizacji.</li>
      </ul>

      <h2>5. Pliki cookie</h2>
      <p>Używamy niezbędnych plików cookie i pamięci przeglądarki:</p>
      <ul>
        <li>sesja zalogowanego Fotografa,</li>
        <li>dostęp do galerii chronionej hasłem (30 dni),</li>
        <li>wybór ulubionych zdjęć Klienta,</li>
        <li>jednorazowe zliczenie otwarcia galerii w ramach wizyty,</li>
        <li>wybrany język serwisu,</li>
        <li>
          źródło wizyty na stronie Lenslie (np. reklama, wyszukiwarka, polecenie) – do zamknięcia przeglądarki; zapisujemy je
          tylko wtedy, gdy założysz konto Fotografa, aby wiedzieć, skąd trafiają do nas nowi użytkownicy.
        </li>
      </ul>
      <p>
        Na stronach informacyjnych Lenslie zliczamy też anonimowo, ile wizyt dotarło do cennika i rejestracji (z podziałem na
        reklamę Google, Facebooka, link polecający, telefon i komputer). Nie używamy do tego plików cookie ani innych danych zapisywanych na
        urządzeniu i nie zapisujemy adresu IP ani żadnych danych osobowych – tylko licznik. W ten sam sposób mierzymy czas
        ładowania stron serwisu (także galerii), żeby utrzymać ich szybkość.
      </p>
      <p>
        Na stronie Lenslie i w panelu Fotografa używamy też tagu Google Ads, aby mierzyć skuteczność naszych reklam (np. czy
        ktoś założył konto po kliknięciu reklamy). Działa on w trybie zgody: dopóki nie klikniesz „Akceptuję”, Google nie
        zapisuje plików cookie, a otrzymuje jedynie anonimowe sygnały bez identyfikatorów. Podstawą jest Twoja zgoda (art. 6
        ust. 1 lit. a RODO), którą możesz w każdej chwili zmienić przyciskiem „Ustawienia cookie” w stopce. Po wyrażeniu zgody,
        przy założeniu konta, przekazujemy Google także zaszyfrowany (zahaszowany) adres e-mail, aby dokładniej przypisać
        rejestrację do reklamy (tzw. rozszerzone konwersje). Odbiorcą danych jest Google Ireland Ltd. Tagu nie ma w galeriach
        Klientów.
      </p>
      <p>
        Na stronach informacyjnych Lenslie (strona główna, cennik, opisy funkcji, rejestracja) – po kliknięciu „Akceptuję” –
        używamy też Microsoft Clarity. Pokazuje nam, jak odwiedzający korzystają ze strony (kliknięcia, przewijanie,
        zanonimizowane nagrania sesji), żebyśmy mogli ją ulepszać. Teksty wpisywane w formularze są maskowane. Podstawą jest
        Twoja zgoda (art. 6 ust. 1 lit. a RODO), którą możesz zmienić przyciskiem „Ustawienia cookie” w stopce. Odbiorcą
        danych jest Microsoft Ireland Operations Ltd. Clarity nie działa w panelu Fotografa ani w galeriach Klientów.
      </p>

      <h2>6. Twoje prawa</h2>
      <p>
        Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przeniesienia oraz
        sprzeciwu. Możesz też złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych. Aby skorzystać z praw, napisz na{" "}
        {COMPANY.email}.
      </p>
    </article>
  );
}

function PrivacyEn() {
  return (
    <article className="legal">
      <p className="legal-draft">
        English translation for information. In case of any discrepancy, the <strong>Polish version</strong> prevails.
      </p>
      <h1>Privacy policy</h1>
      <p className="legal-meta">Effective from: 27 October 2026 · last updated: 6 December 2026 (Lenslie Referrals)</p>

      <h2>1. Data controller</h2>
      <p>
        The controller of the personal data of photographers using Lenslie is {COMPANY.name}, {COMPANY.address}, Poland, VAT ID (NIP){" "}
        {COMPANY.nip}. Contact for data protection matters: {COMPANY.email}.
      </p>
      <p>
        We process photos in galleries and Clients’ data (e.g. the name and email given when choosing favourites) on behalf of the
        Photographer, who is the controller of that data. Clients should contact the Photographer about it.
      </p>

      <h2>2. What data we process and why</h2>
      <ul>
        <li><strong>Photographer’s account</strong>: email, password (encrypted), studio name, logo – to provide the service (Art. 6(1)(b) GDPR).</li>
        <li><strong>Payments and invoices</strong>: billing details – to meet tax obligations (Art. 6(1)(c) GDPR).</li>
        <li><strong>Gallery statistics</strong>: number of views and downloads, without identifying people – to show them to the Photographer (Art. 6(1)(f) GDPR).</li>
        <li><strong>Emails</strong>: gallery expiry reminders and notifications about Clients’ selections – as part of the service.</li>
        <li><strong>News and offers by email</strong>: the Photographer’s email – only with consent given at sign-up or in account settings (Art. 6(1)(a) GDPR). Consent can be withdrawn at any time in account settings or with the “unsubscribe” link in every message.</li>
      </ul>

      <h2>3. How long we keep data</h2>
      <ul>
        <li>Photos: up to 30 days after gallery access expires, then permanently deleted.</li>
        <li>Account data: until the account is deleted.</li>
        <li>Billing data: for the period required by tax law (5 years).</li>
        <li>News consent: until withdrawn.</li>
        <li>Statistics: up to 90 days in the dashboard, deleted together with the gallery.</li>
      </ul>

      <h2>4. Who we share data with</h2>
      <p>We use trusted providers with whom we have data processing agreements:</p>
      <ul>
        <li>Cloudflare – photo storage (R2 storage in the European Union),</li>
        <li>Supabase – accounts and database (servers in the European Union, Ireland),</li>
        <li>Vercel – website hosting,</li>
        <li>Resend – email delivery,</li>
        <li>PayPro S.A. (Przelewy24) – payment processing.</li>
      </ul>
      <p>Some providers are based in the USA. Data transfers are based on standard contractual clauses or the EU-US Data Privacy Framework.</p>

      <h2>4a. Face search (“Find yourself in the photos”)</h2>
      <p>
        If the photographer turns this feature on for a gallery, numeric face descriptions of the faces in the photos are
        created in the photographer's browser (faces themselves are not cut out or stored). The descriptions are stored on
        the server with the gallery and deleted together with it or when the feature is turned off. The searching person's
        selfie is analysed only in their browser and is never sent; only a numeric description is used for matching and is
        not stored. The photographer is responsible for the legal basis (e.g. consent) for processing the data of people in
        the photos; Lenslie acts as a processor. The recognition library and models are loaded from jsDelivr servers.
      </p>

      <h2>4b. AI assistant (chat)</h2>
      <p>
        The website and the photographer dashboard include the “Lenslie assistant” chat. Answers are generated by an AI model
        from Anthropic (Claude); we send it your questions and, in the dashboard, basic information about the signed-in
        photographer's galleries (titles, publishing status, access dates – no passwords or photos). Conversations are not
        used to train models and are not stored permanently – we only keep an anonymous count of questions per day to apply
        a daily limit. If you click “Talk to a human” and enter your e-mail, the conversation and your address are e-mailed
        to the administrator, who will reply.
      </p>

      <h2>4c. Lenslie Studio (contracts, questionnaires, payments)</h2>
      <p>
        In Lenslie Studio the photographer or photography studio stores their clients' data: names, e-mail, phone number,
        event date and venue, the contract, the signature drawn with a finger or mouse, questionnaire answers, payments and
        notes. The photographer is the controller of this data; Lenslie processes it only on the photographer's behalf and
        instructions.
      </p>
      <ul>
        <li>
          <strong>Only the photographer (photography studio) has access to this data.</strong> Nobody else can see it – not
          other Lenslie users and not the Lenslie team: the admin panel does not show Studio client data. Studio can also be
          protected with a PIN.
        </li>
        <li>Clients see only their own contract, questionnaire and payments, via a private link from the photographer.</li>
        <li>Crew members (e.g. a second shooter or videographer) receive job details only when the photographer sends them.</li>
        <li>
          We do not sell the data or use it for advertising or AI training. Lenslie never sends marketing messages to the
          photographer's clients.
        </li>
        <li>
          We access the data only technically, when needed to fix a fault at the photographer's request, or when required by law.
        </li>
        <li>The data is stored in the European Union (Cloudflare R2) until the photographer deletes it or closes the account.</li>
      </ul>

      <h2>4d. Lenslie Referrals (clients for booked dates)</h2>
      <p>
        When a photographer is already booked, they may send the enquirer a link to Lenslie Referrals. The enquirer enters their own
        details (name(s), e-mail, optionally phone), date, town, type of event and a short note, and consents to the enquiry being
        shown to photographers. Lenslie is the controller of this data; the legal basis is consent (Art. 6(1)(a) GDPR). Photographers
        using Lenslie Studio see the enquiry without contact details; at most 3 photographers can reply via chat. Phone and e-mail
        are shown only to the photographer the enquirer chooses. Lenslie sends only messages about the enquiry (new replies and a
        short survey). Consent can be withdrawn at any time with “Withdraw enquiry”; contact details and chats are deleted
        automatically no later than 180 days after the event date.
      </p>

      <h2>5. Cookies</h2>
      <p>We use strictly necessary cookies and browser storage:</p>
      <ul>
        <li>the logged-in Photographer’s session,</li>
        <li>access to a password-protected gallery (30 days),</li>
        <li>the Client’s favourites selection,</li>
        <li>counting a gallery view once per visit,</li>
        <li>the selected website language,</li>
        <li>
          the source of your visit to the Lenslie website (e.g. an ad, a search engine, a referral) – until you close the
          browser; we store it only if you create a Photographer account, to know where new users come from.
        </li>
      </ul>
      <p>
        On Lenslie’s information pages we also count anonymously how many visits reach pricing and sign-up (split by Google
        ads, Facebook, referral links, phone and computer). We use no cookies or other data stored on your device for this, and we store no
        IP address or personal data – only a counter. In the same way we measure how fast the service’s pages
        (including galleries) load, to keep them fast.
      </p>
      <p>
        On the Lenslie website and in the Photographer’s dashboard we also use the Google Ads tag to measure how our ads perform
        (e.g. whether someone signed up after clicking an ad). It runs in consent mode: until you click “Accept”, Google stores
        no cookies and only receives anonymous signals without identifiers. The legal basis is your consent (Art. 6(1)(a)
        GDPR), which you can change at any time with the “Cookie settings” button in the footer. With your consent, when
        you create an account we also send Google your e-mail address in hashed form, to match the sign-up to an ad more
        accurately (enhanced conversions). The recipient is Google Ireland Ltd. The tag is not present in Client galleries.
      </p>
      <p>
        On Lenslie’s information pages (home page, pricing, feature pages, sign-up) – after you click “Accept” – we also use
        Microsoft Clarity. It shows us how visitors use the site (clicks, scrolling, anonymised session recordings) so we can
        improve it. Text typed into forms is masked. The legal basis is your consent (Art. 6(1)(a) GDPR), which you can change
        with the “Cookie settings” button in the footer. The recipient is Microsoft Ireland Operations Ltd. Clarity does not run
        in the Photographer’s dashboard or in Client galleries.
      </p>

      <h2>6. Your rights</h2>
      <p>
        You have the right to access, rectify and erase your data, to restrict processing, to data portability and to object. You
        may also lodge a complaint with the President of the Polish Personal Data Protection Office (UODO) or your local supervisory
        authority. To exercise your rights, write to {COMPANY.email}.
      </p>
    </article>
  );
}

export default async function Polityka() {
  return (await getLang()) === "en" ? <PrivacyEn /> : <PolitykaPl />;
}
