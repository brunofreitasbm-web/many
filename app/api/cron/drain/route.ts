import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/ops/cron-auth";
import { recordWorkerHeartbeat } from "@/lib/ops/worker-health";
import { drainQueue } from "@/lib/queue/drain";

export const maxDuration = 300;

/** Delayed jobs (follow-ups, retries, rate limits) have no webhook to wake them. */
export async function GET(request: Request) {
  if (!isCronRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  await recordWorkerHeartbeat({ pid: process.pid });
  await drainQueue();
  return NextResponse.json({ success: true });
}
