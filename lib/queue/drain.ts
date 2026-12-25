/**
 * On-demand queue processing, for hosts with no always-on process (Vercel).
 * A function starts a worker, empties the queue and closes it. Jobs delayed to
 * the future stay in Redis until a later run finds them due.
 *
 * `npm run worker` is still the way to run an always-on worker elsewhere.
 */

import { getDMQueue } from "@/lib/queue/client";
import { createDMWorker } from "@/lib/queue/dm-worker";

export async function drainQueue({
  budgetMs = 240_000,
  tickMs = 1_000,
}: { budgetMs?: number; tickMs?: number } = {}): Promise<void> {
  const queue = getDMQueue();
  const count = () =>
    queue.getJobCounts("waiting", "active", "prioritized", "delayed");

  // Redis only: an idle run never wakes the database.
  const first = await count();
  if (!Object.values(first).some((n) => n > 0)) return;

  const worker = createDMWorker();
  const deadline = Date.now() + budgetMs;
  let idleTicks = 0;
  try {
    while (idleTicks < 2 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, tickMs));
      const { waiting, active, prioritized } = await count();
      idleTicks = waiting + active + prioritized === 0 ? idleTicks + 1 : 0;
    }
  } finally {
    await worker.close();
  }
}
