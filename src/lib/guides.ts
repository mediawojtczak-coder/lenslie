// Artykuły w sekcji „Poradnik” – jedna lista dla strony /poradnik, mapy strony i linków
export type Guide = {
  slug: string;
  title: [string, string]; // [PL, EN]
  excerpt: [string, string];
  published: string; // RRRR-MM-DD
};

export const GUIDES: Guide[] = [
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
