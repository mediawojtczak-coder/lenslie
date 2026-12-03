"use client";
// Wgrywanie zdjęć niezależne od strony: trwa dalej, gdy fotograf przejdzie gdzie indziej w panelu.
// Stan trzymamy poza komponentami; okienko postępu rysuje GlobalUploads w układzie panelu.
import { useSyncExternalStore } from "react";
import { uploadPhotos, type FileState, type UploadJob } from "@/lib/upload-client";

export type QueueItem = { name: string; state: FileState };
export type UploadState = {
  gallery: string;
  title: string;
  queue: QueueItem[];
  done: number;
  total: number;
  active: boolean;
  error: string;
} | null;

let state: UploadState = null;
let job: UploadJob | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (s: UploadState) => {
  state = s;
  emit();
};
// powiadomienie galerii, że pojawiły się nowe zdjęcia (odświeża siatkę, jeśli jest otwarta)
const ping = (gallery: string, finished = false) => window.dispatchEvent(new CustomEvent("lenslie:uploaded", { detail: { gallery, finished } }));

export function useUploads() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => null,
  );
}

export const uploadBusy = () => Boolean(state?.active);

export async function startGalleryUpload(gallery: string, title: string, files: File[]) {
  if (state?.active) return false;
  set({ gallery, title, queue: files.map((f) => ({ name: f.name, state: { status: "queued", progress: 0 } })), done: 0, total: files.length, active: true, error: "" });
  let finished = 0;
  job = uploadPhotos(gallery, files, (index, st) => {
    if (!state) return;
    const queue = state.queue.map((it, i) => (i === index ? { ...it, state: st } : it));
    if (st.status === "done") {
      finished += 1;
      if (finished % 10 === 0) ping(gallery);
    }
    set({ ...state, queue, done: finished });
  });
  try {
    await job.done;
  } catch (err) {
    if (state) set({ ...state, error: err instanceof Error ? err.message : "Upload failed" });
    const code = (err as { code?: string }).code;
    if (code === "LIMIT" || code === "NO_PLAN" || code === "EXPIRED") window.dispatchEvent(new Event("lenslie:plan"));
  } finally {
    job = null;
    if (state)
      set({
        ...state,
        active: false,
        queue: state.queue.map((it) => (["queued", "preparing", "uploading"].includes(it.state.status) ? { ...it, state: { status: "canceled", progress: 0 } } : it)),
      });
    ping(gallery, true);
    if (state && finished > 0) notifyDone(state.title, finished, state.queue.filter((q) => q.state.status === "error").length, gallery);
  }
  return true;
}

// Informacja o końcu wgrywania: okienko się rozwija (GlobalUploads), dzwoneczek + telefon, a gdy karta jest w tle – powiadomienie systemowe
function notifyDone(title: string, done: number, failed: number, gallery: string) {
  const en = document.documentElement.lang === "en";
  fetch("/api/inbox", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uploaded: { gallery, done, failed } }) })
    .then(() => window.dispatchEvent(new Event("lenslie:inbox")))
    .catch(() => undefined);
  if (document.visibilityState === "visible") return;
  const head = en ? "Upload finished" : "Wgrywanie zakończone";
  const body = en ? `${title}: ${done} photos uploaded` : `${title}: przesłano ${done} zdjęć`;
  try {
    if ("Notification" in window && Notification.permission === "granted") new Notification(head, { body, icon: "/icon-192.png" });
  } catch {
    /* np. Safari w trybie aplikacji – zostaje dzwoneczek */
  }
  const old = document.title;
  document.title = `✓ ${head}`;
  const back = () => {
    document.title = old;
    document.removeEventListener("visibilitychange", back);
  };
  document.addEventListener("visibilitychange", back);
}

export const cancelUpload = (index?: number) => job?.cancel(index);
export const closeUploads = () => {
  if (!state?.active) set(null);
};
