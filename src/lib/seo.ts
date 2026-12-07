// Tytuły stron dla Google: najwyżej ~60 znaków (dłuższe Google ucina w wynikach wyszukiwania)
const MAX = 60;

// Najdłuższa wersja, która się mieści: „Tytuł – dopisek | Lenslie” → „Tytuł | Lenslie” → „Tytuł” → pierwsza część (przed „–” albo do „?”)
export function fitTitle(title: string, extra?: string): string {
  const head = title.includes("? ") ? title.slice(0, title.indexOf("? ") + 1) : title.split(" – ")[0];
  const options = [extra ? `${title} – ${extra} | Lenslie` : "", `${title} | Lenslie`, title, `${head} | Lenslie`, head].filter(Boolean);
  return options.find((o) => o.length <= MAX) ?? options[options.length - 1];
}
