// Alarm (push + e-mail do administratora) przy każdym nieobsłużonym błędzie na serwerze Lenslie
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routeType?: string; routePath?: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { alarm } = await import("@/lib/alarm");
  await alarm("lenslie.com", `${request.method} ${context?.routePath || request.path}`, err, context?.routeType);
}
