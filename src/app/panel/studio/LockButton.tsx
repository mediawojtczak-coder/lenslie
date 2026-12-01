"use client";

import { useRouter } from "next/navigation";

// Ręczne zablokowanie Studio (np. przed odejściem od komputera)
export default function LockButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="st-side-add lk-lockbtn"
      onClick={async () => {
        await fetch("/api/studio/zamek", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "lock" }) }).catch(() => null);
        router.refresh();
      }}
    >
      🔒 Zablokuj Studio
    </button>
  );
}
