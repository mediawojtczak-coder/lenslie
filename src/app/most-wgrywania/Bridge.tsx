"use client";

import { useEffect } from "react";

// Wysyła do R2 tylko pliki z podpisanymi linkami do naszego magazynu (nic innego nie przyjmuje)
const okUrl = (u: string) => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && x.hostname.endsWith(".r2.cloudflarestorage.com") && x.searchParams.has("X-Amz-Signature");
  } catch {
    return false;
  }
};

export default function Bridge() {
  useEffect(() => {
    function onMsg(e: MessageEvent) {
      const d = e.data;
      if (!d || d.type !== "lb-put" || !e.source) return;
      const reply = (m: Record<string, unknown>) => (e.source as Window).postMessage({ ...m, id: d.id }, e.origin);
      if (!okUrl(String(d.url)) || !(d.body instanceof Blob)) return reply({ type: "lb-error", error: "bad request" });
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", d.url);
      xhr.setRequestHeader("Content-Type", String(d.contentType || "application/octet-stream"));
      let last = 0;
      xhr.upload.onprogress = (p) => {
        if (Date.now() - last > 150) {
          last = Date.now();
          reply({ type: "lb-progress", loaded: p.loaded });
        }
      };
      xhr.onload = () => reply(xhr.status >= 200 && xhr.status < 300 ? { type: "lb-done" } : { type: "lb-error", error: `HTTP ${xhr.status}` });
      xhr.onerror = () => reply({ type: "lb-error", error: "network" });
      xhr.send(d.body);
    }
    window.addEventListener("message", onMsg);
    window.parent?.postMessage({ type: "lb-ready" }, "*");
    return () => window.removeEventListener("message", onMsg);
  }, []);
  return null;
}
