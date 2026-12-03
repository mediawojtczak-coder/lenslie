"use client";

import { useRouter } from "next/navigation";
import { useStudioLang } from "@/components/StudioLangProvider";

// Ręczne zablokowanie Studio (np. przed odejściem od komputera)
export default function LockButton() {
  const router = useRouter();
  const en = useStudioLang() === "en";
  return (
    <button
      type="button"
      className="st-side-add lk-lockbtn"
      onClick={async () => {
        await fetch("/api/studio/zamek", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lock" }) }).catch(() => null);
        router.refresh();
      }}
    >
      🔒 {en ? "Lock Studio" : "Zablokuj Studio"}
    </button>
  );
}
