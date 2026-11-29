// Cennik odbitek 10×15 (tylko wersja polska) – wspólny dla panelu, galerii klienta i serwera.
export const PHOTO_PRINT_UNIT = 1; // zł za odbitkę
export const PHOTO_PRINT_MIN = 20; // minimalne zamówienie (sztuk)
export const PHOTO_PRINT_DISCOUNT_FROM = 501; // „powyżej 500 odbitek”
export const PHOTO_PRINT_DISCOUNT = 0.1; // 10% rabatu
export const PHOTO_PRINT_SHIPPING = 15; // InPost do paczkomatu
export const PHOTO_PRINT_MAX = 3000; // zabezpieczenie przed pomyłką
export const PHOTO_PRINT_MAX_COPIES = 50; // odbitek jednego zdjęcia
export const PHOTO_PRINT_COMMISSION = 0.1; // 10% wartości odbitek (bez wysyłki) dla fotografa, gdy zamawia klient
export const PHOTO_PRINT_SIZE = "10×15";
export type PhotoPaper = "blysk" | "mat";
export const PAPER_LABEL: Record<PhotoPaper, string> = { blysk: "błyszczący", mat: "matowy" };

export function photoPrintPrice(count: number) {
  const subtotal = count * PHOTO_PRINT_UNIT;
  const discount = count >= PHOTO_PRINT_DISCOUNT_FROM ? Math.round(subtotal * PHOTO_PRINT_DISCOUNT * 100) / 100 : 0;
  const prints = Math.round((subtotal - discount) * 100) / 100;
  return { count, subtotal, discount, prints, shipping: PHOTO_PRINT_SHIPPING, total: Math.round((prints + PHOTO_PRINT_SHIPPING) * 100) / 100 };
}

export const zl = (n: number) => `${n.toLocaleString("pl-PL", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} zł`;

// Sprzedaż odbitek przez fotografa (sam drukuje i wysyła): jego ceny i dostawy, Lenslie pobiera 10% z salda
export const OWN_FEE = 0.1;
export type OwnMethod = { id: string; name: string; price: number; address: boolean };
export type OwnPrints = {
  price: number; // zł za odbitkę 10×15
  min: number; // minimalna liczba odbitek
  methods: OwnMethod[]; // sposoby dostawy, w tym odbiór osobisty (address: false)
  payInfo: string; // jak klient płaci fotografowi (BLIK, przelew…)
};
export const DEFAULT_OWN: OwnPrints = {
  price: 2,
  min: 10,
  methods: [
    { id: "inpost", name: "Paczkomat InPost", price: 15, address: true },
    { id: "odbior", name: "Odbiór osobisty", price: 0, address: false },
  ],
  payInfo: "",
};
export function ownPrice(own: OwnPrints, count: number, method?: OwnMethod) {
  const prints = Math.round(count * own.price * 100) / 100;
  const shipping = method?.price ?? 0;
  return { prints, shipping, total: Math.round((prints + shipping) * 100) / 100, fee: Math.round(prints * OWN_FEE * 100) / 100 };
}
