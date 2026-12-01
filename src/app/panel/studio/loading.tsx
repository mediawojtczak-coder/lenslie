// Szkielet Studio – pokazuje się od razu po kliknięciu, zanim serwer przygotuje dane
export default function StudioLoading() {
  return (
    <div className="app-body" aria-busy="true" aria-label="Ładowanie Studio…">
      <aside className="app-side">
        <div className="sk sk-line" style={{ height: 44, borderRadius: 999, marginBottom: 18 }} />
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="sk sk-line" style={{ width: `${60 + ((i * 13) % 30)}%`, height: 14, margin: "16px 10px" }} />
        ))}
      </aside>
      <main className="app-main">
        <div className="page-loading">
          <div className="sk sk-line" style={{ width: "28%", height: 30 }} />
          <div className="st-tiles" style={{ marginTop: 18 }}>
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="sk" style={{ height: 96, borderRadius: 18 }} />
            ))}
          </div>
          <div className="sk" style={{ height: 120, borderRadius: 20, marginTop: 4 }} />
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="sk" style={{ height: 58, borderRadius: 12, marginTop: 10 }} />
          ))}
        </div>
      </main>
    </div>
  );
}
