"use client";

export default function PrintButton({ label = "Wydrukuj albo zapisz jako PDF" }: { label?: string }) {
  return (
    <button type="button" className="um-ghost" onClick={() => window.print()}>
      {label}
    </button>
  );
}
