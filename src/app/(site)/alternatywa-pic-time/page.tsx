import type { Metadata } from "next";
import AltCompare from "@/components/AltCompare";

export const metadata: Metadata = {
  title: "Pic-Time po polsku? Alternatywa: galerie od 5 zł | Lenslie",
  description:
    "Szukasz alternatywy dla Pic-Time? Lenslie: polski panel, ceny w złotówkach, galeria od 5 zł bez abonamentu, BLIK. Wybór zdjęć przez klienta, sprzedaż, zdjęcia od gości, umowy i faktury KSeF.",
  alternates: { canonical: "/alternatywa-pic-time" },
};

// Strona porównawcza pod wyszukiwania „pic time”, „pic-time alternatywa”, „pic time cennik” (tylko PL)
export default function AlternatywaPicTime() {
  return (
    <AltCompare
      name="Pic-Time"
      kicker="Alternatywa dla Pic-Time"
      h1="Galerie dla klientów po polsku i w złotówkach – bez abonamentu w dolarach."
      lead="Lenslie to polska galeria zdjęć online dla fotografów. Oddajesz sesję na link i hasło, klient wybiera i pobiera zdjęcia, a Ty płacisz tylko za opublikowaną galerię – od 5 zł, BLIK-iem albo przelewem."
      rows={[
        ["Język panelu i galerii", "Polski i angielski", "Angielski"],
        ["Waluta i płatności", "Złotówki – BLIK, przelew, karta (Przelewy24)", "Dolary amerykańskie, karta"],
        ["Model cenowy", "Płacisz za galerię: od 5 zł za sesję, ślub do 50 GB na rok za 25 zł", "Abonament: Beginner 7 $, Professional 21 $, Advanced 42 $ miesięcznie przy płatności rocznej"],
        ["Darmowy start", "Darmowe konto, wersje robocze i 20 zł na pierwsze galerie", "Darmowy plan: 10 GB zdjęć, po 3 miesiącach 3 GB"],
        ["Wybór zdjęć przez klienta", "W każdej galerii, bez dopłat", "Rozbudowane wybory i proofing albumów w planach Professional i Advanced"],
        ["Sprzedaż zdjęć", "Pakiet w cenie sesji i dopłata za kolejne zdjęcia – pieniądze trafiają prosto do Ciebie, bez prowizji", "Sklep z odbitkami i plikami; prowizja od marży, niższa w wyższych planach"],
        ["Umowy, faktury, kalendarz", "Lenslie Studio: umowy z podpisem online, zadatki, faktury z KSeF, kalendarz", "Integracje z zewnętrznymi programami do zarządzania studiem"],
      ]}
      theirs="Pic-Time ma też mocne strony: sklep z odbitkami z ponad 30 laboratoriów, aplikację mobilną, synchronizację wyborów z Lightroomem w wyższych planach i automatyczne kampanie sprzedażowe. Porównujemy uczciwie – sprawdź, co pasuje do Twojej pracy."
      note="Ceny Pic-Time według ich publicznego cennika (pic-time.com/pricing) z grudnia 2026 r., w dolarach amerykańskich; mogą się zmieniać. Ceny Lenslie – według cennika lenslie.com."
      qa={[
        ["Czy Pic-Time jest po polsku?", "Panel i galerie Pic-Time są po angielsku, a ceny w dolarach. Lenslie ma polski i angielski panel, galerie w języku klienta i ceny w złotówkach."],
        ["Czy mogę przenieść się z Pic-Time?", "Tak. Nowe sesje oddajesz od razu w Lenslie, a stare galerie w Pic-Time zostawiasz do końca abonamentu. Zdjęcia wgrywasz przez przeglądarkę, aplikację na komputer albo wtyczkę do Lightrooma."],
        ["Czy Lenslie wymaga abonamentu?", "Nie. Płacisz tylko za galerie, które oddajesz klientom – od 5 zł. Jeśli oddajesz dużo sesji, możesz wybrać abonament Pro od 59 zł miesięcznie z jedną pulą miejsca na wszystkie galerie."],
        ["Czy klient może dokupić zdjęcia i zapłacić BLIK-iem?", "Tak. Ustalasz, ile zdjęć jest w pakiecie i ile kosztuje każde kolejne. Klient płaci prosto Tobie (BLIK, przelew), a Ty jednym kliknięciem udostępniasz zdjęcia."],
      ]}
    />
  );
}
