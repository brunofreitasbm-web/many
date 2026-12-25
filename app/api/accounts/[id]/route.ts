import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { canManageWorkspace, getCurrentWorkspaceContext } from "@/lib/workspace-access";

const bodySchema = z.object({ paused: z.boolean() });

/** Pause or resume every automatic reply of one account. */
export async function PATCH(request: NextRequest, segmentData: { params: Promise<{ id: string }> }) {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  }
  const { id } = await segmentData.params;
  // Scoped by workspace, so another workspace's account is simply not found.
  const { count } = await prisma.instagramAccount.updateMany({
    where: { id, workspaceId: context.workspaceId },
    data: { paused: body.data.paused },
  });
  if (!count) {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
