"use client";

export default function PrintButton() {
  return (
    <button type="button" className="um-ghost" onClick={() => window.print()}>
      Wydrukuj albo zapisz jako PDF
    </button>
  );
}
