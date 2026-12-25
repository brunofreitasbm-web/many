export type AccountStatus =
  | "answering"
  | "paused"
  | "disconnected"
  | "no-campaign"
  | "failing";

export function accountStatus(account: {
  paused: boolean;
  webhookSubscribed: boolean;
  tokenExpiresAt: Date | null;
  activeCampaigns: number;
  sentToday: number;
  failedToday: number;
}): AccountStatus {
  if (account.paused) return "paused";
  const expired = account.tokenExpiresAt && account.tokenExpiresAt.getTime() < Date.now();
  if (!account.webhookSubscribed || expired) return "disconnected";
  if (account.activeCampaigns === 0) return "no-campaign";
  if (account.failedToday > 0 && account.sentToday === 0) return "failing";
  return "answering";
}
