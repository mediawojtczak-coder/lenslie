import type { Metadata } from "next";
import Bridge from "./Bridge";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// Ukryta strona-pośrednik do wysyłania plików z galerii na własnych domenach (patrz lib/upload-bridge.ts)
export default function Page() {
  return <Bridge />;
}
