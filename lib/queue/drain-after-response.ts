import { after } from "next/server";
import { drainQueue } from "@/lib/queue/drain";

/** Process what a webhook just queued, once the response is sent. Vercel only. */
export function drainAfterResponse() {
  if (!process.env.VERCEL) return;
  after(() =>
    drainQueue().catch((error) => console.error("[drain] failed:", error))
  );
}
