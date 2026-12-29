// Galerie na własnych domenach fotografów (np. galerie.studio.pl) nie mogą wysyłać plików prosto do R2,
// bo R2 przyjmuje wysyłki tylko ze strony lenslie.com (CORS). Wtedy plik idzie przez ukrytą ramkę
// z www.lenslie.com (/most-wgrywania), która wysyła go dalej tym samym podpisanym linkiem.
const ORIGIN = "https://www.lenslie.com";

export function needsBridge() {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return !(h === "lenslie.com" || h.endsWith(".lenslie.com") || h === "localhost" || h.endsWith(".vercel.app"));
}

let frame: Promise<Window> | null = null;
function getFrame(): Promise<Window> {
  if (!frame) {
    frame = new Promise<Window>((resolve, reject) => {
      const f = document.createElement("iframe");
      f.src = `${ORIGIN}/most-wgrywania`;
      f.title = "upload";
      f.setAttribute("aria-hidden", "true");
      f.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden";
      const timer = setTimeout(() => {
        window.removeEventListener("message", onMsg);
        frame = null;
        reject(new Error("bridge"));
      }, 20000);
      function onMsg(e: MessageEvent) {
        if (e.origin === ORIGIN && e.data?.type === "lb-ready" && f.contentWindow) {
          clearTimeout(timer);
          window.removeEventListener("message", onMsg);
          resolve(f.contentWindow);
        }
      }
      window.addEventListener("message", onMsg);
      document.body.appendChild(f);
    });
  }
  return frame;
}

export async function bridgePut(url: string, body: Blob, type: string, onProgress: (loaded: number) => void): Promise<void> {
  const w = await getFrame();
  const id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  return new Promise<void>((resolve, reject) => {
    function onMsg(e: MessageEvent) {
      if (e.origin !== ORIGIN || e.data?.id !== id) return;
      if (e.data.type === "lb-progress") onProgress(Number(e.data.loaded) || 0);
      else {
        window.removeEventListener("message", onMsg);
        if (e.data.type === "lb-done") resolve();
        else reject(new Error(String(e.data.error || "network")));
      }
    }
    window.addEventListener("message", onMsg);
    w.postMessage({ type: "lb-put", id, url, body, contentType: type }, ORIGIN);
  });
}
