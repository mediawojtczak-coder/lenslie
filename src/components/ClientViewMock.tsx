// „Tak zobaczy to Twój klient” – dwa telefony z prawdziwym układem galerii: okładka i siatka zdjęć
const ph = (n: number) => `/home/foto-${n}.jpg`;

export default function ClientViewMock({ lang = "pl" }: { lang?: "pl" | "en" }) {
  const en = lang === "en";
  const names = en ? "Emma & James" : "Anna & Marek";
  const cols = [
    [1, 4, 6],
    [2, 7, 3],
  ];
  return (
    <div className="cv" aria-hidden="true">
      <div className="cv-phone cv-cover">
        <div className="cv-screen">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home/okladka.jpg" alt="" loading="lazy" decoding="async" />
          <span className="cv-studio">{en ? "Studio Rose Photography" : "Studio Foto Róża"}</span>
          <span className="cv-title">
            <b>{names}</b>
            <i>14 · 09 · 2026</i>
            <em>{en ? "View photos" : "Zobacz zdjęcia"}</em>
          </span>
        </div>
      </div>
      <div className="cv-phone cv-grid">
        <div className="cv-screen">
          <div className="cv-bar">
            <b>{names}</b>
            <span>{en ? "Slideshow" : "Pokaz slajdów"}</span>
          </div>
          <div className="cv-cols">
            {cols.map((c, i) => (
              <div key={i}>
                {c.map((n, j) => (
                  <span key={n} className={`cv-ph${(i + j) % 2 ? " tall" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ph(n)} alt="" loading="lazy" decoding="async" />
                    {n === 4 || n === 7 ? <i className="cv-heart">♥</i> : null}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <div className="cv-pick">
            <span>♥ {en ? "12 favourites" : "12 ulubionych"}</span>
            <b>{en ? "Download" : "Pobierz"}</b>
          </div>
        </div>
      </div>
    </div>
  );
}
