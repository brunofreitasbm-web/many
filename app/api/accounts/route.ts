import { NextRequest, NextResponse } from "next/server";
import { accountStatus, type AccountStatus } from "@/lib/accounts/status";
import { prisma } from "@/lib/db/client";
import { canManageWorkspace, getCurrentWorkspaceContext } from "@/lib/workspace-access";

export interface AccountSummary {
  id: string;
  username: string;
  status: AccountStatus;
  activeCampaigns: number;
  sentToday: number;
  failedToday: number;
  lastError: string | null;
  followers: number | null;
}

export interface AccountsResponse {
  accounts: AccountSummary[];
  canManage: boolean;
}

/**
 * Every connected account side by side. Database only, so opening the page costs
 * one short wake-up and no Instagram requests.
 */
export async function GET(request: NextRequest) {
  const context = await getCurrentWorkspaceContext();
  if (!context) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const { workspaceId } = context;

  // "Today" is the viewer's day, so the browser says when it started.
  const requested = new Date(request.nextUrl.searchParams.get("since") ?? "");
  const since = Number.isNaN(requested.getTime())
    ? new Date(Date.now() - 24 * 60 * 60 * 1000)
    : requested;

  const [accounts, campaigns, logs, failures] = await Promise.all([
    prisma.instagramAccount.findMany({
      where: { workspaceId },
      orderBy: { connectedAt: "asc" },
      select: {
        id: true,
        username: true,
        paused: true,
        webhookSubscribed: true,
        tokenExpiresAt: true,
        followerSnapshots: { orderBy: { date: "desc" }, take: 1, select: { followersCount: true } },
      },
    }),
    prisma.automation.groupBy({
      by: ["instagramAccountId"],
      where: { workspaceId, isActive: true },
      _count: { _all: true },
    }),
    prisma.dmLog.groupBy({
      by: ["instagramAccountId", "status"],
      where: { workspaceId, createdAt: { gte: since } },
      _count: { _all: true },
    }),
    prisma.dmLog.findMany({
      where: { workspaceId, status: "FAILED", createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      distinct: ["instagramAccountId"],
      select: { instagramAccountId: true, errorMessage: true },
    }),
  ]);

  const count = (accountId: string, status: "SENT" | "FAILED") =>
    logs.find((row) => row.instagramAccountId === accountId && row.status === status)?._count._all ?? 0;

  const data: AccountsResponse = {
    canManage: canManageWorkspace(context.role),
    accounts: accounts.map((account) => {
      const activeCampaigns =
        campaigns.find((row) => row.instagramAccountId === account.id)?._count._all ?? 0;
      const sentToday = count(account.id, "SENT");
      const failedToday = count(account.id, "FAILED");
      return {
        id: account.id,
        username: account.username,
        status: accountStatus({ ...account, activeCampaigns, sentToday, failedToday }),
        activeCampaigns,
        sentToday,
        failedToday,
        lastError: failures.find((row) => row.instagramAccountId === account.id)?.errorMessage ?? null,
        followers: account.followerSnapshots[0]?.followersCount ?? null,
      };
    }),
  };
  return NextResponse.json({ success: true, data });
}
