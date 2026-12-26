import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/client";
import { decryptToken } from "@/lib/meta/oauth";
import { zernioRequest } from "@/lib/zernio/client";
import { canManageWorkspace, getCurrentWorkspaceContext } from "@/lib/workspace-access";

const schema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.enum(["image/jpeg", "image/png", "video/mp4", "video/quicktime"]),
});

/** A one-hour upload address, so the file goes straight from the browser to Zernio. */
export async function POST(request: NextRequest) {
  const context = await getCurrentWorkspaceContext();
  if (!context) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  if (!canManageWorkspace(context.role)) {
    return NextResponse.json({ success: false, error: "Only owners and admins can publish" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Use a JPG, PNG, MP4 or MOV file." }, { status: 400 });
  }
  const connection = await prisma.zernioConnection.findUnique({ where: { workspaceId: context.workspaceId } });
  if (!connection) return NextResponse.json({ success: false, error: "Connect Zernio first." }, { status: 400 });
  try {
    const data = await zernioRequest<{ uploadUrl: string; publicUrl: string }>({
      apiKey: decryptToken(connection.apiKey),
      path: "/media/presign",
      method: "POST",
      body: parsed.data,
    });
    return NextResponse.json({ success: true, data: { uploadUrl: data.uploadUrl, publicUrl: data.publicUrl } });
  } catch {
    return NextResponse.json({ success: false, error: "Zernio did not accept the file. Try again." }, { status: 502 });
  }
}
