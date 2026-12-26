import { NextResponse } from "next/server";
import { attachPendingNextReels } from "@/lib/automation/attach-next-reel";
import { isCronRequest } from "@/lib/ops/cron-auth";
import { reconcileComments } from "@/lib/polling/comment-reconciler";
import { drainQueue } from "@/lib/queue/drain";
import { attachPublishedPosts } from "@/lib/zernio/publish";

export const maxDuration = 300;

/**
 * Safety net for comments that webhooks miss. This is what wakes the database
 * when nothing is happening, so its interval in vercel.json sets the idle cost.
 */
export async function GET(request: Request) {
  if (!isCronRequest(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  await attachPublishedPosts();
  await attachPendingNextReels();
  await reconcileComments();
  await drainQueue({ budgetMs: 180_000 });
  return NextResponse.json({ success: true });
}
