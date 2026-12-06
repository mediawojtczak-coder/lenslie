import Link from "next/link";
import { coupleName, type StudioClient } from "@/lib/studio";
import CalendarTools from "./CalendarTools";

const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["pon", "wt", "śr", "czw", "pt", "sob", "nd"];
const DOW_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Kalendarz zleceń: miesiąc, kilka zleceń jednego dnia, ostrzeżenie po przekroczeniu limitu
export default function CalendarView({ clients, month, today, dayLimit, calUrl, lang = "pl" }: { clients: StudioClient[]; month: string; today: string; dayLimit: number; calUrl: string | null; lang?: "pl" | "en" }) {
  const en = lang === "en";
  const t = (pl: string, e: string) => (en ? e : pl);
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  const byDay: Record<string, StudioClient[]> = {};
  for (const c of clients) if (c.date?.startsWith(month)) (byDay[c.date] ??= []).push(c);
  for (const k of Object.keys(byDay)) byDay[k].sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));
  const inMonth = Object.values(byDay).reduce((s, l) => s + l.length, 0);
  const busyDays = Object.values(byDay).filter((l) => l.length > dayLimit).length;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  while (cells.length % 7) cells.push(null);

  return (
    <>
      <div className="st-cal-head">
        <Link href={`/panel/studio?tab=kalendarz&m=${prev}`} className="st-cal-nav" aria-label={t("Poprzedni miesiąc", "Previous month")}>
          ‹
        </Link>
        <h2>
          {(en ? MONTHS_EN : MONTHS)[m - 1]} {y}
        </h2>
        <Link href={`/panel/studio?tab=kalendarz&m=${next}`} className="st-cal-nav" aria-label={t("Następny miesiąc", "Next month")}>
          ›
        </Link>
        {month !== today.slice(0, 7) && (
          <Link href="/panel/studio?tab=kalendarz" className="st-text" style={{ marginLeft: 8 }}>
            {t("Dziś", "Today")}
          </Link>
        )}
        <span className="st-cal-sum">
          {inMonth} {en ? (inMonth === 1 ? "job" : "jobs") : inMonth === 1 ? "zlecenie" : inMonth >= 2 && inMonth <= 4 ? "zlecenia" : "zleceń"}
          {busyDays > 0 && (
            <b>
              {" "}
              · {busyDays} {en ? `${busyDays === 1 ? "day" : "days"} over the limit` : `${busyDays === 1 ? "dzień" : "dni"} ponad limit`}
            </b>
          )}
        </span>
      </div>
      <div className="st-cal">
        {(en ? DOW_EN : DOW).map((d) => (
          <div className="st-cal-dow" key={d}>
            {d}
          </div>
        ))}
        {cells.map((day, i) => {
          if (!day) return <div className="st-cal-day empty" key={`e${i}`} />;
          const list = byDay[day] ?? [];
          const over = list.length > dayLimit;
          const cls = ["st-cal-day", day === today && "today", day < today && "past", list.length > 0 && "has", over && "over"].filter(Boolean).join(" ");
          return (
            <div className={cls} key={day}>
              <span className="st-cal-num">
                {Number(day.slice(8))}
                {list.length > 1 && <em>{list.length}×</em>}
              </span>
              {!en && list.length >= dayLimit && day >= today && (
                <Link href={`/panel/studio/polecenia?v=moje&polec=${day}`} className="st-cal-pol" title="Ktoś pyta o ten termin? Poleć klienta innym fotografom">
                  ✦ Poleć
                </Link>
              )}
              {list.map((c) => (
                <Link key={c.id} href={`/panel/studio/${c.id}`} className={`st-cal-job ${c.status === "signed" ? "ok" : c.status === "sent" ? "wait" : "draft"}`} title={`${coupleName(c, lang)} – ${c.kind}${c.place ? `, ${c.place}` : ""}`}>
                  {c.time && <i>{c.time}</i>}
                  {coupleName(c, lang)}
                </Link>
              ))}
            </div>
          );
        })}
      </div>
      <p className="st-cal-legend">
        <span className="st-cal-job ok">{t("podpisana", "signed")}</span>
        <span className="st-cal-job wait">{t("czeka na podpis", "awaiting signature")}</span>
        <span className="st-cal-job draft">{t("szkic", "draft")}</span>
      </p>
      <CalendarTools dayLimit={dayLimit} calUrl={calUrl} />
    </>
  );
}
