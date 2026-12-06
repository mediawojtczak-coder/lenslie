import type { Metadata } from "next";
import AltCompare from "@/components/AltCompare";

export const metadata: Metadata = {
  title: "Alternatywa dla Photonesto – galerie, umowy i faktury w jednym | Lenslie",
  description:
    "Szukasz alternatywy dla Photonesto? Lenslie: galeria od 5 zł, ślub do 15 GB na rok za 25 zł, abonament Pro od 59 zł/mies. Wybór i sprzedaż zdjęć, zdjęcia od gości, umowy online i faktury KSeF.",
  alternates: { canonical: "/alternatywa-photonesto" },
};

// Strona porównawcza pod wyszukiwania „photonesto alternatywa”, „photonesto cennik”, „photonesto opinie” (tylko PL)
export default function AlternatywaPhotonesto() {
  return (
    <AltCompare
      name="Photonesto"
      kicker="Alternatywa dla Photonesto"
      h1="Galerie dla klientów, umowy i faktury – wszystko w jednym miejscu."
      lead="Lenslie to polska galeria zdjęć online dla fotografów. Oprócz galerii z wyborem i sprzedażą zdjęć masz Lenslie Studio: umowy podpisywane online, zadatki, kalendarz i faktury z KSeF."
      rows={[
        ["Mała sesja", "od 5 zł – do 1,5 GB (ok. 200 zdjęć)", "8 zł – do 50 zdjęć"],
        ["Średnia sesja", "od 7 zł – do 5 GB (ok. 650 zdjęć)", "11 zł – do 300 zdjęć"],
        ["Duża sesja / ślub", "od 10 zł – do 15 GB; całe wesele do 30 GB od 20 zł", "13 zł – bez limitu zdjęć"],
        ["Abonament", "Pro od 59 zł miesięcznie (708 zł za rok) – można zrezygnować w każdej chwili", "Nielimitowany dostęp: 1600 zł za 12 miesięcy"],
        ["Umowy i faktury", "Lenslie Studio: umowy z podpisem online, zadatki, ankieta dla pary, faktury z KSeF", "System rezerwacji sesji (od 0 do 16 zł miesięcznie)"],
        ["Zdjęcia od gości wesela", "Kod QR na stole + „Znajdź siebie” jednym selfie", "Sesje grupowe z różnymi cenami zdjęć"],
      ]}
      theirs="Photonesto to sprawdzony serwis z długą historią – ma m.in. system rezerwacji sesji, sesje grupowe i sprzedaż produktów (odbitki, fotoobrazy). Porównujemy uczciwie – sprawdź, co pasuje do Twojej pracy."
      note="Ceny Photonesto według ich publicznego cennika z grudnia 2026 r. (cena zależy też od okresu publikacji); mogą się zmieniać. Ceny Lenslie – według cennika lenslie.com, za 1 miesiąc publikacji; dłuższe okresy w cenniku."
      qa={[
        ["Czy mogę przenieść się z Photonesto?", "Tak. Nowe sesje oddajesz od razu w Lenslie, a stare galerie w Photonesto zostawiasz do końca ich publikacji. Zdjęcia wgrywasz przez przeglądarkę, aplikację na komputer albo wtyczkę do Lightrooma."],
        ["Czym Lenslie różni się od Photonesto?", "Oprócz galerii z wyborem i sprzedażą zdjęć Lenslie ma Studio do prowadzenia firmy: umowy podpisywane online, zadatki, ankietę dla pary, kalendarz, faktury z KSeF i bony. Do tego zdjęcia od gości przez kod QR, „Znajdź siebie”, projektor albumów i filmy w galerii."],
        ["Czy klient może dokupić zdjęcia i zapłacić BLIK-iem?", "Tak. Ustalasz, ile zdjęć jest w pakiecie i ile kosztuje każde kolejne. Klient płaci prosto Tobie (BLIK, przelew), a Ty jednym kliknięciem udostępniasz zdjęcia bez znaku wodnego."],
        ["Ile kosztuje Lenslie?", "Konto jest darmowe i dostajesz 20 zł na start. Płacisz za opublikowaną galerię – od 5 zł – albo wybierasz abonament Pro od 59 zł miesięcznie, jeśli robisz dużo sesji."],
      ]}
    />
  );
}
