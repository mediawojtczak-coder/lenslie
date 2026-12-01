// Faktura w strukturze FA(3) dla KSeF – faktura fotografa dla klienta (usługa), w PLN.
// Obsługa: zwolnienie z VAT (art. 113 – „zw”) albo stawka VAT (23/8/5/0).

export type InvoiceLine = { name: string; qty: number; unit: string; price: number; vat: "zw" | "23" | "8" | "5" | "0" };
export type InvoiceData = {
  number: string;
  issueDate: string; // RRRR-MM-DD
  saleDate: string; // RRRR-MM-DD
  place?: string;
  seller: { nip: string; name: string; address1: string; address2: string; email?: string; phone?: string };
  buyer: { nip?: string; name: string; address1?: string; address2?: string; email?: string };
  lines: InvoiceLine[];
  exemptBasis?: string; // np. „art. 113 ust. 1 ustawy o VAT”
  paid?: { date: string } | null; // zapłacono
  dueDate?: string;
  bankAccount?: string;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n2 = (v: number) => (Math.round(v * 100) / 100).toFixed(2);
const r2 = (v: number) => Math.round(v * 100) / 100;

export function invoiceTotals(d: Pick<InvoiceData, "lines">) {
  const by: Record<string, { net: number; vat: number }> = {};
  for (const l of d.lines) {
    const net = r2(l.qty * l.price);
    const rate = l.vat === "zw" ? 0 : Number(l.vat) / 100;
    (by[l.vat] ??= { net: 0, vat: 0 }).net = r2(by[l.vat].net + net);
    by[l.vat].vat = r2(by[l.vat].vat + net * rate);
  }
  for (const k of Object.keys(by)) by[k].vat = r2(by[k].vat);
  const net = r2(Object.values(by).reduce((s, x) => s + x.net, 0));
  const vat = r2(Object.values(by).reduce((s, x) => s + x.vat, 0));
  return { by, net, vat, gross: r2(net + vat) };
}

export function buildFa3(d: InvoiceData, now = new Date()): string {
  const t = invoiceTotals(d);
  const exempt = Boolean(t.by["zw"]);
  const nip = d.seller.nip.replace(/\D/g, "");
  const bnip = d.buyer.nip?.replace(/\D/g, "");
  const tag = (name: string, v: string | number | undefined | null) => (v === undefined || v === null || v === "" ? "" : `<${name}>${esc(String(v))}</${name}>`);
  // sumy wg stawek: P_13_1/P_14_1 – 23%, P_13_2/P_14_2 – 8%, P_13_3/P_14_3 – 5%, P_13_6_1 – 0%, P_13_7 – zwolnione
  const sums = [
    t.by["23"] ? `<P_13_1>${n2(t.by["23"].net)}</P_13_1><P_14_1>${n2(t.by["23"].vat)}</P_14_1>` : "",
    t.by["8"] ? `<P_13_2>${n2(t.by["8"].net)}</P_13_2><P_14_2>${n2(t.by["8"].vat)}</P_14_2>` : "",
    t.by["5"] ? `<P_13_3>${n2(t.by["5"].net)}</P_13_3><P_14_3>${n2(t.by["5"].vat)}</P_14_3>` : "",
    t.by["0"] ? `<P_13_6_1>${n2(t.by["0"].net)}</P_13_6_1>` : "",
    t.by["zw"] ? `<P_13_7>${n2(t.by["zw"].net)}</P_13_7>` : "",
  ].join("");
  const zwolnienie = exempt
    ? `<Zwolnienie><P_19>1</P_19><P_19A>${esc(d.exemptBasis || "art. 113 ust. 1 ustawy z dnia 11 marca 2004 r. o podatku od towarów i usług")}</P_19A></Zwolnienie>`
    : `<Zwolnienie><P_19N>1</P_19N></Zwolnienie>`;
  const rows = d.lines
    .map(
      (l, i) =>
        `<FaWiersz><NrWierszaFa>${i + 1}</NrWierszaFa><P_7>${esc(l.name)}</P_7><P_8A>${esc(l.unit || "usł.")}</P_8A><P_8B>${l.qty}</P_8B><P_9A>${n2(l.price)}</P_9A><P_11>${n2(l.qty * l.price)}</P_11><P_12>${l.vat}</P_12></FaWiersz>`,
    )
    .join("");
  const platnosc =
    d.paid || d.dueDate || d.bankAccount
      ? `<Platnosc>${d.paid ? `<Zaplacono>1</Zaplacono><DataZaplaty>${d.paid.date}</DataZaplaty>` : ""}${!d.paid && d.dueDate ? `<TerminPlatnosci><Termin>${d.dueDate}</Termin></TerminPlatnosci>` : ""}<FormaPlatnosci>6</FormaPlatnosci>${d.bankAccount ? `<RachunekBankowy><NrRB>${d.bankAccount.replace(/\s/g, "")}</NrRB></RachunekBankowy>` : ""}</Platnosc>`
      : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<Faktura xmlns="http://crd.gov.pl/wzor/2025/06/25/13775/" xmlns:etd="http://crd.gov.pl/xml/schematy/dziedzinowe/mf/2022/01/05/eD/DefinicjeTypy/">
<Naglowek><KodFormularza kodSystemowy="FA (3)" wersjaSchemy="1-0E">FA</KodFormularza><WariantFormularza>3</WariantFormularza><DataWytworzeniaFa>${now.toISOString().replace(/\.\d+Z$/, "Z")}</DataWytworzeniaFa><SystemInfo>Lenslie Studio</SystemInfo></Naglowek>
<Podmiot1><DaneIdentyfikacyjne><NIP>${nip}</NIP><Nazwa>${esc(d.seller.name)}</Nazwa></DaneIdentyfikacyjne><Adres><KodKraju>PL</KodKraju><AdresL1>${esc(d.seller.address1)}</AdresL1>${tag("AdresL2", d.seller.address2)}</Adres>${d.seller.email || d.seller.phone ? `<DaneKontaktowe>${tag("Email", d.seller.email)}${tag("Telefon", d.seller.phone)}</DaneKontaktowe>` : ""}</Podmiot1>
<Podmiot2><DaneIdentyfikacyjne>${bnip ? `<NIP>${bnip}</NIP>` : "<BrakID>1</BrakID>"}<Nazwa>${esc(d.buyer.name)}</Nazwa></DaneIdentyfikacyjne>${d.buyer.address1 ? `<Adres><KodKraju>PL</KodKraju><AdresL1>${esc(d.buyer.address1)}</AdresL1>${tag("AdresL2", d.buyer.address2)}</Adres>` : ""}${d.buyer.email ? `<DaneKontaktowe><Email>${esc(d.buyer.email)}</Email></DaneKontaktowe>` : ""}<JST>2</JST><GV>2</GV></Podmiot2>
<Fa><KodWaluty>PLN</KodWaluty><P_1>${d.issueDate}</P_1>${tag("P_1M", d.place)}<P_2>${esc(d.number)}</P_2><P_6>${d.saleDate}</P_6>${sums}<P_15>${n2(t.gross)}</P_15><Adnotacje><P_16>2</P_16><P_17>2</P_17><P_18>2</P_18><P_18A>2</P_18A>${zwolnienie}<NoweSrodkiTransportu><P_22N>1</P_22N></NoweSrodkiTransportu><P_23>2</P_23><PMarzy><P_PMarzyN>1</P_PMarzyN></PMarzy></Adnotacje><RodzajFaktury>VAT</RodzajFaktury>${rows}${platnosc}</Fa>
</Faktura>`;
}
