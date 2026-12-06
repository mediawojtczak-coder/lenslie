import type { Metadata } from "next";
import AltCompare from "@/components/AltCompare";

export const metadata: Metadata = {
  title: "Alternatywa dla Zalamo – galerie dla fotografów od 5 zł | Lenslie",
  description:
    "Szukasz alternatywy dla Zalamo? Lenslie: galeria z sesji od 5 zł, ślub do 15 GB na rok za 25 zł, bez kupowania pakietów z góry. Wybór i sprzedaż zdjęć, zdjęcia od gości, umowy i faktury KSeF.",
  alternates: { canonical: "/alternatywa-zalamo" },
};

// Strona porównawcza pod wyszukiwania „zalamo alternatywa”, „zalamo cennik”, „zalamo opinie” (tylko PL)
export default function AlternatywaZalamo() {
  return (
    <AltCompare
      name="Zalamo"
      kicker="Alternatywa dla Zalamo"
      h1="Galerie dla klientów taniej niż w Zalamo – bez kupowania pakietów z góry."
      lead="Lenslie to polska galeria zdjęć online dla fotografów. Oddajesz sesję na link i hasło, klient wybiera i pobiera zdjęcia, a Ty płacisz tylko za opublikowaną galerię – od 5 zł."
      rows={[
        ["Galeria z sesji", "od 5 zł (do 1,5 GB, ok. 200 zdjęć); 12 zł na rok", "17,50 zł netto (21,53 zł brutto) za sesję; taniej w pakietach kupowanych z góry"],
        ["Galeria ze ślubu", "25 zł za rok (do 15 GB), 50 zł za całe wesele do 30 GB", "81,25 zł netto (101,56 zł brutto) za ślub; w pakietach od 50 zł netto"],
        ["Najniższa cena", "Bez pakietów – ta sama cena przy 1 i przy 100 galeriach", "Wymaga zakupu pakietu (np. 50 sesji za 615 zł brutto, 30 ślubów za 1845 zł brutto)"],
        ["Na start", "20 zł na pierwsze galerie, darmowe konto i wersje robocze", "5 darmowych sesji albo 2 śluby"],
        ["Abonament dla dużych studiów", "Pro od 59 zł miesięcznie – wszystkie galerie w jednej puli", "Pakiety sesji i ślubów"],
        ["Umowy, faktury, kalendarz", "Lenslie Studio: umowy z podpisem online, zadatki, faktury z KSeF, kalendarz", "Organizer i strona dla narzeczonych"],
      ]}
      theirs="Zalamo ma też swoje mocne strony, m.in. stronę i organizer dla narzeczonych oraz druk produktów (Zalamo Print). Porównujemy uczciwie – sprawdź, co pasuje do Twojej pracy."
      note="Ceny Zalamo według ich publicznego cennika z grudnia 2026 r.; mogą się zmieniać. Ceny Lenslie – według cennika lenslie.com."
      qa={[
        ["Czy mogę przenieść się z Zalamo?", "Tak. Nowe sesje oddajesz od razu w Lenslie, a stare galerie w Zalamo zostawiasz do końca ich ważności. Zdjęcia wgrywasz przez przeglądarkę, aplikację na komputer albo wtyczkę do Lightrooma."],
        ["Czy Lenslie jest tańsze od Zalamo?", "Przy pojedynczych sesjach i ślubach zwykle tak – galeria z sesji kosztuje od 5 zł, a ślub do 15 GB na rok 25 zł, bez kupowania pakietów z góry. Dokładne ceny są w cenniku Lenslie."],
        ["Czy klient może dokupić zdjęcia i zapłacić BLIK-iem?", "Tak. Ustalasz, ile zdjęć jest w pakiecie i ile kosztuje każde kolejne. Klient płaci prosto Tobie (BLIK, przelew), a Ty jednym kliknięciem udostępniasz zdjęcia bez znaku wodnego."],
        ["Czy klient musi zakładać konto?", "Nie. Klient dostaje link i hasło – otwiera galerię na telefonie albo komputerze i pobiera zdjęcia."],
      ]}
    />
  );
}
