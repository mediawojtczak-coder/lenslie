import type { GuideDef } from "@/components/GuideArticle";

// Treść nowych poradników (PL/EN). Ceny pakietów zgodne z src/lib/plans.ts.

export const G_COST: GuideDef = {
  slug: "ile-kosztuje-galeria-online",
  published: "2026-12-04",
  publishedLabel: ["Opublikowano 4 grudnia 2026", "Published 4 December 2026"],
  title: ["Ile kosztuje galeria online dla fotografa? Abonament czy płatność za galerię", "How much does an online gallery for photographers cost?"],
  description: [
    "Ile kosztuje galeria zdjęć dla klienta: abonament miesięczny czy opłata za jedną galerię, co wpływa na cenę i jak policzyć koszt jednej sesji. Przykładowe ceny Lenslie.",
    "What a client photo gallery costs: a monthly subscription or a fee per gallery, what affects the price and how to work out the cost of one session. Example Lenslie prices.",
  ],
  intro: [
    "Fotograf, który zaczyna oddawać zdjęcia w galerii online zamiast przez WeTransfer czy Dysk Google, zwykle pyta o jedno: ile to będzie kosztować miesięcznie? Odpowiedź zależy głównie od tego, czy narzędzie rozlicza się abonamentem, czy płacisz za każdą galerię osobno – i od tego, ile sesji robisz w roku.",
    "Photographers moving from WeTransfer or Google Drive to an online gallery usually ask one thing: how much will it cost per month? The answer depends mostly on whether the tool charges a subscription or a fee per gallery – and on how many sessions you shoot a year.",
  ],
  body: [
    { h: ["Dwa modele: abonament albo opłata za galerię", "Two models: a subscription or a fee per gallery"] },
    {
      table: {
        head: [
          ["Abonament miesięczny", "Monthly subscription"],
          ["Opłata za galerię", "Fee per gallery"],
        ],
        rows: [
          [["Kiedy płacisz", "When you pay"], ["Co miesiąc, także w sezonie bez sesji", "Every month, even off-season with no shoots"], ["Tylko gdy publikujesz galerię dla klienta", "Only when you publish a gallery for a client"]],
          [["Dla kogo", "Who it suits"], ["Duże studia z wieloma sesjami tygodniowo", "Big studios with many sessions a week"], ["Większość fotografów: sezonowo, kilka–kilkanaście sesji w miesiącu", "Most photographers: seasonal, a few to a dozen sessions a month"]],
          [["Koszt sesji", "Cost per session"], ["Trudno policzyć – zależy od miesiąca", "Hard to tell – depends on the month"], ["Znany z góry, łatwo doliczyć do pakietu klienta", "Known upfront, easy to add to the client's package"]],
          [["Przerwa w pracy", "A break from work"], ["Płacisz dalej albo tracisz galerie", "You keep paying or lose your galleries"], ["Nic nie płacisz", "You pay nothing"]],
        ],
      },
    },
    { h: ["Co wpływa na cenę galerii", "What affects the price of a gallery"] },
    {
      ul: [
        [["Wielkość galerii – sesja portretowa to ok. 200 zdjęć, wesele często 1000–2000."], ["Gallery size – a portrait session is about 200 photos, a wedding often 1,000–2,000."]],
        [["Czas dostępu dla klienta – miesiąc na pobranie zdjęć czy rok na wracanie do galerii."], ["How long the client has access – a month to download or a year to come back."]],
        [["Funkcje w cenie: wybór zdjęć przez klienta, sprzedaż zdjęć, odbitki, filmy, zdjęcia od gości."], ["Included features: client proofing, photo sales, prints, videos, guest uploads."]],
        [["Prowizje – część platform bierze procent od sprzedaży zdjęć w galerii."], ["Commissions – some platforms take a percentage of photo sales in the gallery."]],
      ],
    },
    { h: ["Ile kosztuje galeria w Lenslie", "What a gallery costs in Lenslie"] },
    {
      p: [
        "Konto i panel są bezpłatne. Płacisz tylko za galerię, którą publikujesz dla klienta – jednorazowo, bez abonamentu. Cena zależy od wielkości galerii i tego, jak długo klient ma do niej dostęp:",
        "Your account and dashboard are free. You only pay for a gallery you publish for a client – one-off, no subscription. The price depends on the gallery size and how long the client has access:",
      ],
    },
    {
      ul: [
        [["Mała (do 1,5 GB, ok. 200 zdjęć) – od 5 zł za miesiąc do 12 zł za rok dostępu."], ["Small (up to 1.5 GB, about 200 photos) – from 5 zł for a month to 12 zł for a year of access."]],
        [["Średnia (do 5 GB, ok. 650 zdjęć) – od 7 zł do 18 zł za rok."], ["Medium (up to 5 GB, about 650 photos) – from 7 zł to 18 zł for a year."]],
        [["Duża (do 15 GB, ok. 2000 zdjęć) – od 10 zł do 25 zł za rok. Wystarcza na cały reportaż ślubny."], ["Large (up to 15 GB, about 2,000 photos) – from 10 zł to 25 zł for a year. Enough for a whole wedding."]],
        [["Mega (do 30 GB, ok. 4000 zdjęć) – od 20 zł do 50 zł za rok. Na wesela w pełnej rozdzielczości."], ["Mega (up to 30 GB, about 4,000 photos) – from 20 zł to 50 zł for a year. For full weddings in high resolution."]],
      ],
    },
    {
      p: [
        ["Pełny cennik z wszystkimi okresami znajdziesz na stronie ", { href: "/cennik", text: ["Cennik", "Pricing"] }, ". Sprzedaż zdjęć w galerii jest bez prowizji Lenslie – pieniądze klienta trafiają prosto do Ciebie."],
        ["See all periods on the ", { href: "/cennik", text: ["Cennik", "Pricing"] }, " page. Photo sales in the gallery carry no Lenslie commission – the client's money goes straight to you."],
      ],
    },
    { h: ["Jak policzyć koszt na jedną sesję", "How to work out the cost per session"] },
    {
      p: [
        "Przykład: robisz 25 wesel i 60 sesji rodzinnych w roku. Przy opłacie za galerię wesele z rocznym dostępem kosztuje 25 zł, a sesja rodzinna na 3 miesiące 8 zł – razem 1105 zł rocznie, czyli ok. 13 zł na sesję. To kwota, którą bez problemu wliczysz w cenę pakietu dla klienta, a w miesiącach bez zleceń nie płacisz nic.",
        "Example: you shoot 25 weddings and 60 family sessions a year. With a fee per gallery, a wedding with a year of access costs 25 zł and a 3-month family session 8 zł – 1,105 zł a year in total, about 13 zł per session. That's easy to build into the client's package, and in months with no shoots you pay nothing.",
      ],
    },
    {
      p: [
        ["Zobacz też, ", { href: "/poradnik/jak-przekazac-zdjecia-klientowi", text: ["jak przekazać zdjęcia klientowi", "how to deliver photos to clients"] }, " i czym różni się galeria od WeTransferu czy Dysku Google."],
        ["See also ", { href: "/poradnik/jak-przekazac-zdjecia-klientowi", text: ["jak przekazać zdjęcia klientowi", "how to deliver photos to clients"] }, " and how a gallery differs from WeTransfer or Google Drive."],
      ],
    },
  ],
  qa: [
    [
      ["Czy galeria online dla fotografa może być darmowa?", "Can an online gallery for photographers be free?"],
      [
        "Darmowe są zwykle ogólne dyski (Dysk Google, WeTransfer), ale nie mają wyboru zdjęć przez klienta, hasła do galerii ani Twojego wyglądu. W Lenslie konto jest darmowe, a płacisz dopiero za opublikowaną galerię.",
        "General-purpose drives (Google Drive, WeTransfer) are usually free, but they lack client proofing, gallery passwords and your branding. In Lenslie the account is free and you only pay for a published gallery.",
      ],
    ],
    [
      ["Co się dzieje z galerią po końcu dostępu?", "What happens to the gallery when access ends?"],
      [
        "Klient przed końcem dostaje przypomnienie, a Ty możesz przedłużyć dostęp jednym kliknięciem. Możesz też pozwolić klientowi samemu przedłużyć galerię.",
        "The client gets a reminder before access ends, and you can extend it with one click. You can also let the client extend the gallery themselves.",
      ],
    ],
    [
      ["Czy mogę doliczyć galerię do ceny sesji?", "Can I add the gallery to the session price?"],
      [
        "Tak – większość fotografów wlicza koszt galerii w pakiet. Przy kilku–kilkunastu złotych za galerię klient nawet tego nie odczuje, a dostaje elegancką galerię zamiast linku do dysku.",
        "Yes – most photographers include the gallery in their package. At the price of a coffee per gallery the client won't notice, and they get an elegant gallery instead of a drive link.",
      ],
    ],
  ],
  cta: {
    title: ["Sprawdź koszt swojej pierwszej galerii", "Check the cost of your first gallery"],
    text: ["Załóż darmowe konto, wgraj zdjęcia i zobacz cenę przed publikacją.", "Create a free account, upload photos and see the price before publishing."],
  },
};

export const G_SELL: GuideDef = {
  slug: "jak-sprzedawac-zdjecia-z-sesji",
  published: "2026-12-04",
  publishedLabel: ["Opublikowano 4 grudnia 2026", "Published 4 December 2026"],
  title: ["Jak sprzedawać dodatkowe zdjęcia z sesji – bez maili i przelewów", "How to sell extra photos from a session"],
  description: [
    "Sprzedaż zdjęć z sesji w galerii online: pakiet w cenie, dopłata za każde kolejne zdjęcie, płatność klienta i odbitki. Praktyczny poradnik dla fotografów.",
    "Selling photos from a session in an online gallery: a package included, a price for each extra photo, client payment and prints. A practical guide for photographers.",
  ],
  intro: [
    "Klient zawsze chce „jeszcze tylko kilka zdjęć”. Jeśli pakiet obejmuje 30 ujęć, a klientowi podoba się 45, to 15 zdjęć, które możesz sprzedać – pod warunkiem, że zakup jest prosty. Dopisywanie numerów w mailu, liczenie dopłaty i czekanie na przelew sprawia, że klient często rezygnuje.",
    "Clients always want “just a few more photos”. If the package covers 30 shots and the client loves 45, that's 15 photos you can sell – as long as buying is easy. Numbers in e-mails, calculating extra costs and waiting for a bank transfer make clients give up.",
  ],
  body: [
    { h: ["Model, który działa: pakiet + dopłata za zdjęcie", "A model that works: a package plus a price per photo"] },
    {
      p: [
        "Ustal, ile zdjęć jest w cenie sesji, i podaj cenę każdego kolejnego. Klient wybiera w galerii tyle, ile chce – i od razu widzi, ile dopłaci. Najlepiej sprawdza się cena, która nie wymaga zastanowienia: 15–30 zł za dodatkowe zdjęcie przy sesjach rodzinnych i portretowych.",
        "Decide how many photos the session includes and set a price for each extra one. The client picks as many as they like in the gallery – and sees the extra cost right away. Prices that need no thought work best: 15–30 zł per extra photo for family and portrait sessions.",
      ],
    },
    { h: ["Jak to wygląda w galerii Lenslie", "How it works in a Lenslie gallery"] },
    {
      ul: [
        [["Klient ogląda zdjęcia ze znakiem wodnym i zaznacza te, które chce."], ["The client views watermarked photos and marks the ones they want."]],
        [["Galeria liczy na bieżąco: ile zdjęć jest w pakiecie, ile ponad i jaka jest dopłata."], ["The gallery counts as they go: how many are in the package, how many extra and the extra cost."]],
        [["Klient płaci w galerii, a pieniądze trafiają prosto na Twoje konto – Lenslie nie bierze prowizji."], ["The client pays in the gallery and the money goes straight to your account – Lenslie takes no commission."]],
        [["Ty dostajesz powiadomienie i listę wybranych zdjęć, a po obróbce udostępniasz je bez znaku wodnego."], ["You get a notification and the list of chosen photos, and after editing you release them without the watermark."]],
      ],
    },
    { h: ["Trzy rzeczy, które podnoszą sprzedaż", "Three things that increase sales"] },
    {
      ul: [
        [["Pokaż więcej, niż jest w pakiecie. Klient wybiera z 80 zdjęć, a nie z 30 – wtedy naturalnie chce więcej."], ["Show more than the package includes. The client chooses from 80 photos, not 30 – then they naturally want more."]],
        [["Daj czas. Galeria dostępna przez kilka tygodni sprzedaje lepiej niż link ważny 3 dni."], ["Give them time. A gallery open for a few weeks sells better than a link valid for 3 days."]],
        [
          ["Dodaj odbitki. Klient może zamówić ", { href: "/odbitki", text: ["odbitki 10×15", "10×15 prints"] }, " prosto z galerii – to dodatkowy przychód bez Twojej pracy."],
          ["Add prints. The client can order 10×15 prints straight from the gallery – extra income without extra work."],
        ],
      ],
    },
    {
      p: [
        ["Szczegóły funkcji znajdziesz na stronie ", { href: "/funkcje/sprzedaz-zdjec", text: ["Sprzedaż zdjęć", "Photo sales"] }, ". Jeśli zastanawiasz się, jak klient wybiera zdjęcia, przeczytaj też ", { href: "/poradnik/jak-klient-wybiera-zdjecia", text: ["jak klient wybiera zdjęcia do obróbki", "how clients choose photos"] }, "."],
        ["Feature details are on the ", { href: "/funkcje/sprzedaz-zdjec", text: ["Sprzedaż zdjęć", "Photo sales"] }, " page. To see how clients pick photos, read ", { href: "/poradnik/jak-klient-wybiera-zdjecia", text: ["jak klient wybiera zdjęcia do obróbki", "how clients choose photos"] }, "."],
      ],
    },
  ],
  qa: [
    [
      ["Czy Lenslie bierze prowizję od sprzedanych zdjęć?", "Does Lenslie take a commission on sold photos?"],
      ["Nie. Płatność klienta trafia prosto do Ciebie. Płacisz tylko za samą galerię.", "No. The client's payment goes straight to you. You only pay for the gallery itself."],
    ],
    [
      ["Jak chronić zdjęcia przed pobraniem przed zapłatą?", "How do I protect photos from being downloaded before payment?"],
      [
        "Włącz znak wodny i wyłącz pobieranie. Klient widzi zdjęcia, ale pobierze je w pełnej jakości dopiero po zakupie.",
        "Turn on the watermark and switch off downloads. The client sees the photos but only downloads them in full quality after buying.",
      ],
    ],
    [
      ["Ile kosztować powinno dodatkowe zdjęcie?", "How much should an extra photo cost?"],
      [
        "Zależy od rynku i rodzaju sesji. Dobrze działa cena, przy której klient nie liczy długo – często 15–30 zł za zdjęcie przy sesjach rodzinnych. Możesz też dać pakiet, np. 10 dodatkowych zdjęć taniej.",
        "It depends on your market and session type. A price that needs no long thought works well – often 15–30 zł per photo for family sessions. You can also offer a bundle, e.g. 10 extra photos for less.",
      ],
    ],
  ],
  cta: {
    title: ["Włącz sprzedaż zdjęć w swojej galerii", "Turn on photo sales in your gallery"],
    text: ["Konto jest bezpłatne, a sprzedaż bez prowizji.", "Your account is free and sales carry no commission."],
  },
};

export const G_ALBUM: GuideDef = {
  slug: "wybor-zdjec-do-albumu-slubnego",
  published: "2026-12-04",
  publishedLabel: ["Opublikowano 4 grudnia 2026", "Published 4 December 2026"],
  title: ["Wybór zdjęć do albumu ślubnego – jak para wybiera i akceptuje projekt", "Choosing photos for a wedding album – picks and design approval"],
  description: [
    "Jak para młoda wybiera zdjęcia do albumu ślubnego, ile zdjęć zmieścić, jak wysłać projekt albumu do akceptacji i zebrać uwagi do stron bez maili. Poradnik dla fotografów.",
    "How a couple picks photos for their wedding album, how many to include, and how to send the album design for approval and collect page comments without e-mails.",
  ],
  intro: [
    "Album ślubny to najprzyjemniejsza i najbardziej czasochłonna część zlecenia. Najwięcej czasu nie zajmuje samo projektowanie, tylko dwie rzeczy wokół niego: wybór zdjęć przez parę i poprawki po pierwszej wersji. Oba kroki da się bardzo skrócić.",
    "A wedding album is the most enjoyable and most time-consuming part of the job. Most time isn't spent designing, but on two things around it: the couple choosing photos and revisions after the first draft. Both steps can be shortened a lot.",
  ],
  body: [
    { h: ["Krok 1. Ustal limit zdjęć do albumu", "Step 1. Set the album photo limit"] },
    {
      p: [
        "Album 30×30 cm na 20 rozkładówek mieści zwykle 60–90 zdjęć. Podaj parze konkretną liczbę z pakietu, np. 70. W galerii Lenslie ustawiasz limit wyboru z opisem „do albumu” – para widzi, ile już wybrała, i nie przekroczy limitu.",
        "A 30×30 cm album with 20 spreads usually fits 60–90 photos. Give the couple a specific number from their package, e.g. 70. In a Lenslie gallery you set a selection limit labelled “for the album” – the couple sees how many they've picked and can't go over.",
      ],
    },
    { h: ["Krok 2. Para wybiera w galerii", "Step 2. The couple picks in the gallery"] },
    {
      p: [
        "Para przegląda galerię razem, na telefonie lub komputerze, i zaznacza serduszkiem zdjęcia do albumu. Wybór się zapisuje, więc mogą wracać przez kilka dni. Na koniec wysyłają wybór z notatką, a Ty dostajesz listę nazw plików gotową do Lightrooma.",
        "The couple browses the gallery together on a phone or computer and marks album photos with a heart. Picks are saved so they can come back over several days. Finally they send the selection with a note, and you get a list of file names ready for Lightroom.",
      ],
    },
    { h: ["Krok 3. Projekt i akceptacja bez maili", "Step 3. Design and approval without e-mails"] },
    {
      p: [
        ["Z wybranych zdjęć ", { href: "/funkcje/projektor-albumow", text: ["Projektor albumów", "Album designer"] }, " układa rozkładówki. Gotowy projekt wysyłasz parze jednym linkiem: widzą album jak książkę, mogą dodać komentarz do konkretnej strony („zamieńmy to zdjęcie na to z obrączkami”) albo od razu zaakceptować projekt. Ty dostajesz powiadomienie i widzisz uwagi przy stronach."],
        ["From the chosen photos the ", { href: "/funkcje/projektor-albumow", text: ["Projektor albumów", "Album designer"] }, " lays out the spreads. You send the finished design to the couple with one link: they see the album like a book, can comment on a specific page (“let's swap this for the one with the rings”) or approve it straight away. You get a notification and see comments next to the pages."],
      ],
    },
    {
      table: {
        head: [
          ["Mail z PDF-em", "E-mail with a PDF"],
          ["Projekt albumu w Lenslie", "Album proof in Lenslie"],
        ],
        rows: [
          [["Uwagi", "Comments"], ["„Na stronie 14 to drugie zdjęcie od lewej…”", "“On page 14 the second photo from the left…”"], ["Komentarz przypięty do konkretnej rozkładówki", "A comment pinned to the exact spread"]],
          [["Akceptacja", "Approval"], ["„Chyba jest ok” w wiadomości", "“Looks ok I think” in a message"], ["Przycisk „Akceptuję projekt” z datą", "An “Approve design” button with a date"]],
          [["Wersje", "Versions"], ["Kilka PDF-ów i niepewność, który jest ostatni", "Several PDFs and doubt about which is latest"], ["Para zawsze widzi aktualny projekt", "The couple always sees the current design"]],
        ],
      },
    },
    { h: ["Krok 4. Druk", "Step 4. Printing"] },
    {
      p: [
        ["Po akceptacji pobierasz pliki do drukarni albo zamawiasz ", { href: "/funkcje/druk-albumow", text: ["druk albumu", "album printing"] }, " prosto z panelu. Masz potwierdzenie akceptacji, więc nie ma ryzyka sporu o wybrane zdjęcia."],
        ["After approval you download the print files or order ", { href: "/funkcje/druk-albumow", text: ["druk albumu", "album printing"] }, " straight from the dashboard. You have the approval on record, so there's no risk of a dispute over the chosen photos."],
      ],
    },
  ],
  qa: [
    [
      ["Ile zdjęć zmieścić w albumie ślubnym?", "How many photos fit in a wedding album?"],
      [
        "Zwykle 3–5 zdjęć na rozkładówkę, czyli 60–100 zdjęć w albumie na 20 rozkładówek. Mniej zdjęć na stronie wygląda bardziej elegancko.",
        "Usually 3–5 photos per spread, so 60–100 photos in a 20-spread album. Fewer photos per page looks more elegant.",
      ],
    ],
    [
      ["Co, jeśli para wybierze za dużo zdjęć?", "What if the couple picks too many photos?"],
      ["Limit w galerii na to nie pozwoli. Jeśli para chce więcej, możesz zaproponować dodatkowe rozkładówki za dopłatą.", "The gallery limit won't allow it. If they want more, you can offer extra spreads for an additional fee."],
    ],
    [
      ["Czy para musi zakładać konto, żeby zaakceptować projekt?", "Does the couple need an account to approve the design?"],
      ["Nie. Wystarczy link od Ciebie – projekt otwiera się w przeglądarce, na telefonie i komputerze.", "No. Your link is enough – the design opens in the browser on a phone or computer."],
    ],
  ],
  cta: {
    title: ["Zaprojektuj album i wyślij go do akceptacji", "Design an album and send it for approval"],
    text: ["Wybór zdjęć, projekt i akceptacja w jednym miejscu.", "Picks, design and approval in one place."],
  },
};

export const G_PASSWORD: GuideDef = {
  slug: "galeria-zdjec-z-haslem",
  published: "2026-12-04",
  publishedLabel: ["Opublikowano 4 grudnia 2026", "Published 4 December 2026"],
  title: ["Galeria zdjęć z hasłem – jak bezpiecznie udostępnić zdjęcia klientowi", "Password-protected photo gallery – sharing photos with clients safely"],
  description: [
    "Jak udostępnić zdjęcia klientowi prywatnie: galeria z hasłem, termin dostępu, kontrola pobierania i znak wodny. Dlaczego link do dysku to za mało przy zdjęciach rodzin i dzieci.",
    "How to share photos privately with clients: a password-protected gallery, an access period, download control and watermarks. Why a drive link isn't enough for family photos.",
  ],
  intro: [
    "Zdjęcia z sesji rodzinnej, ślubu czy komunii to prywatne chwile – często z dziećmi. Link do folderu na dysku, który ktoś przekaże dalej w grupie na Messengerze, otwiera je dla każdego. Galeria z hasłem rozwiązuje ten problem i jednocześnie wygląda dużo bardziej profesjonalnie.",
    "Photos from a family session, a wedding or a christening are private moments – often with children. A drive folder link forwarded in a group chat opens them to anyone. A password-protected gallery solves this and looks far more professional too.",
  ],
  body: [
    { h: ["Co powinna mieć prywatna galeria", "What a private gallery should have"] },
    {
      ul: [
        [["Hasło – bez niego nikt nie zobaczy zdjęć, nawet jeśli zna link."], ["A password – without it nobody sees the photos, even with the link."]],
        [["Termin dostępu – galeria nie wisi w internecie latami bez potrzeby."], ["An access period – the gallery doesn't stay online for years for no reason."]],
        [["Kontrolę pobierania – wszystko w pełnej jakości, tylko wersje do internetu albo bez pobierania."], ["Download control – everything in full quality, web versions only, or no downloads."]],
        [["Znak wodny – gdy zdjęcia są do wyboru lub zakupu, a nie do oddania."], ["A watermark – when photos are for choosing or buying, not yet delivered."]],
        [["Brak indeksowania – galeria klienta nie pojawia się w Google."], ["No indexing – the client's gallery doesn't show up in Google."]],
      ],
    },
    { h: ["Link do dysku a galeria z hasłem", "A drive link vs a password-protected gallery"] },
    {
      table: {
        head: [
          ["Link do dysku", "Drive link"],
          ["Galeria Lenslie z hasłem", "Lenslie gallery with a password"],
        ],
        rows: [
          [["Kto ma dostęp", "Who has access"], ["Każdy, kto dostanie link", "Anyone who gets the link"], ["Tylko osoby znające hasło", "Only people with the password"]],
          [["Termin", "Duration"], ["Bez końca albo do ręcznego usunięcia", "Forever, or until you delete it"], ["Ustalony okres z przypomnieniem przed końcem", "A set period with a reminder before it ends"]],
          [["Pobieranie", "Downloads"], ["Wszystko albo nic", "All or nothing"], ["Pełna jakość, wersje do internetu lub bez pobierania", "Full quality, web versions or no downloads"]],
          [["Wygląd", "Look"], ["Lista plików", "A list of files"], ["Okładka, Twoje logo i elegancki układ zdjęć", "A cover, your logo and an elegant layout"]],
        ],
      },
    },
    { h: ["Jak to ustawić w Lenslie", "How to set it up in Lenslie"] },
    {
      p: [
        "Każda galeria Lenslie ma hasło od początku – generujesz je jednym kliknięciem albo wpisujesz własne. W oknie „Udostępnij klientowi” kopiujesz link razem z hasłem, wysyłasz e-mail prosto z panelu albo pokazujesz klientowi kod QR. Galerie klientów nie są widoczne w wyszukiwarkach.",
        "Every Lenslie gallery has a password from the start – generate one with a click or type your own. In the “Share with client” window you copy the link with the password, send an e-mail straight from the dashboard or show the client a QR code. Client galleries are not visible in search engines.",
      ],
    },
    {
      p: [
        ["Chcesz porównać różne sposoby oddawania zdjęć? Przeczytaj ", { href: "/poradnik/jak-przekazac-zdjecia-klientowi", text: ["WeTransfer, Dysk Google czy galeria online", "WeTransfer, Google Drive or an online gallery"] }, ", a jeśli robisz śluby – ", { href: "/poradnik/galeria-slubna-online", text: ["jak oddać parze zdjęcia z wesela", "how to deliver wedding photos"] }, "."],
        ["Want to compare ways of delivering photos? Read ", { href: "/poradnik/jak-przekazac-zdjecia-klientowi", text: ["WeTransfer, Dysk Google czy galeria online", "WeTransfer, Google Drive or an online gallery"] }, ", and if you shoot weddings – ", { href: "/poradnik/galeria-slubna-online", text: ["jak oddać parze zdjęcia z wesela", "how to deliver wedding photos"] }, "."],
      ],
    },
  ],
  qa: [
    [
      ["Czy klient musi zakładać konto, żeby zobaczyć zdjęcia?", "Does the client need an account to see the photos?"],
      ["Nie. Wystarczy link i hasło – galeria działa w przeglądarce na telefonie i komputerze.", "No. The link and password are enough – the gallery works in the browser on a phone or computer."],
    ],
    [
      ["Czy mogę zmienić hasło po wysłaniu galerii?", "Can I change the password after sharing the gallery?"],
      ["Tak, w każdej chwili. Stare hasło przestaje działać, a nowe wysyłasz klientowi.", "Yes, at any time. The old password stops working and you send the client the new one."],
    ],
    [
      ["Czy goście weselni mogą zobaczyć galerię bez dostępu do wszystkiego?", "Can wedding guests see the gallery without full access?"],
      [
        "Tak – możesz dać gościom osobny link z ograniczonym pobieraniem, a para zachowuje pełny dostęp.",
        "Yes – you can give guests a separate link with limited downloads while the couple keeps full access.",
      ],
    ],
  ],
  cta: {
    title: ["Wyślij klientowi prywatną galerię", "Send your client a private gallery"],
    text: ["Konto jest bezpłatne. Płacisz dopiero, gdy publikujesz galerię.", "Your account is free. You only pay when you publish a gallery."],
  },
};
