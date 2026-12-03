// Artykuły w sekcji „Poradnik” – jedna lista dla strony /poradnik, mapy strony i linków
export type Guide = {
  slug: string;
  title: [string, string]; // [PL, EN]
  excerpt: [string, string];
  published: string; // RRRR-MM-DD
};

export const GUIDES: Guide[] = [
  {
    slug: "ile-kosztuje-galeria-online",
    title: ["Ile kosztuje galeria online dla fotografa?", "How much does an online gallery for photographers cost?"],
    excerpt: [
      "Abonament czy opłata za galerię, co wpływa na cenę i jak policzyć koszt jednej sesji – z przykładowym wyliczeniem na cały sezon.",
      "Subscription or a fee per gallery, what affects the price and how to work out the cost per session – with a worked example for a whole season.",
    ],
    published: "2026-12-04",
  },
  {
    slug: "jak-sprzedawac-zdjecia-z-sesji",
    title: ["Jak sprzedawać dodatkowe zdjęcia z sesji", "How to sell extra photos from a session"],
    excerpt: [
      "Pakiet w cenie, dopłata za każde kolejne zdjęcie i płatność w galerii – bez maili, liczenia i czekania na przelew.",
      "A package included, a price per extra photo and payment in the gallery – no e-mails, sums or waiting for transfers.",
    ],
    published: "2026-12-04",
  },
  {
    slug: "wybor-zdjec-do-albumu-slubnego",
    title: ["Wybór zdjęć do albumu ślubnego i akceptacja projektu", "Choosing photos for a wedding album and approving the design"],
    excerpt: [
      "Ile zdjęć zmieścić, jak para wybiera w galerii i jak zebrać uwagi do stron albumu bez maili z PDF-ami.",
      "How many photos fit, how the couple picks in the gallery and how to collect page comments without PDFs by e-mail.",
    ],
    published: "2026-12-04",
  },
  {
    slug: "galeria-zdjec-z-haslem",
    title: ["Galeria zdjęć z hasłem – bezpieczne udostępnianie zdjęć klientowi", "Password-protected photo gallery for clients"],
    excerpt: [
      "Hasło, termin dostępu, kontrola pobierania i znak wodny – dlaczego link do dysku to za mało przy zdjęciach rodzin i dzieci.",
      "A password, an access period, download control and watermarks – why a drive link isn't enough for family photos.",
    ],
    published: "2026-12-04",
  },
  {
    slug: "galeria-slubna-online",
    title: ["Galeria ślubna online – jak oddać parze zdjęcia z wesela", "How to deliver wedding photos to a couple"],
    excerpt: [
      "Zajawka, pełna galeria w sekcjach, wybór zdjęć do albumu, film i zdjęcia od gości – jak oddać ślub tak, żeby para chętnie pokazywała zdjęcia dalej.",
      "A sneak peek, the full gallery in sections, album picks, the film and guests' photos – how to deliver a wedding the couple will love sharing.",
    ],
    published: "2026-12-01",
  },
  {
    slug: "jak-klient-wybiera-zdjecia",
    title: ["Jak klient wybiera zdjęcia do obróbki lub albumu", "How clients choose photos for editing or an album"],
    excerpt: [
      "Koniec maili z numerami plików: serduszka w galerii, limit wyboru, notatka klienta i lista nazw plików prosto do Lightrooma.",
      "No more e-mails full of file numbers: hearts in the gallery, a selection limit, the client's note and file names straight into Lightroom.",
    ],
    published: "2026-12-01",
  },
  {
    slug: "jak-przekazac-zdjecia-klientowi",
    title: [
      "Jak przekazać zdjęcia klientowi – WeTransfer, Dysk Google czy galeria online?",
      "How to deliver photos to clients – WeTransfer, Google Drive or an online gallery?",
    ],
    excerpt: [
      "Porównanie najpopularniejszych sposobów oddawania sesji: limity, wygoda klienta, wybór zdjęć i to, jak wygląda Twoja praca w oczach klienta.",
      "A comparison of the most popular ways to deliver a session: limits, client convenience, photo proofing and how your work looks to the client.",
    ],
    published: "2026-11-25",
  },
];
