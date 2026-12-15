// Alarm (push + e-mail do administratora) przy każdym nieobsłużonym błędzie na serwerze Lenslie
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routeType?: string; routePath?: string }) {
  // import tylko w środowisku Node.js – wersja „edge” nie dostaje bibliotek push/e-mail
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { alarm } = await import("@/lib/alarm");
    await alarm("lenslie.com", `${request.method} ${context?.routePath || request.path}`, err, context?.routeType);
  }
}
