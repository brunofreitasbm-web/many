import { describe, expect, it } from "vitest";
import { accountStatus } from "../lib/accounts/status";

const ok = {
  paused: false,
  webhookSubscribed: true,
  tokenExpiresAt: null,
  activeCampaigns: 1,
  sentToday: 0,
  failedToday: 0,
};

describe("accountStatus", () => {
  it("is answering when everything is in order", () => {
    expect(accountStatus(ok)).toBe("answering");
  });
  it("reports paused before anything else", () => {
    expect(accountStatus({ ...ok, paused: true, webhookSubscribed: false })).toBe("paused");
  });
  it("asks to reconnect without a webhook or with an expired token", () => {
    expect(accountStatus({ ...ok, webhookSubscribed: false })).toBe("disconnected");
    expect(accountStatus({ ...ok, tokenExpiresAt: new Date(Date.now() - 1000) })).toBe("disconnected");
  });
  it("shows that nothing is configured to answer", () => {
    expect(accountStatus({ ...ok, activeCampaigns: 0 })).toBe("no-campaign");
  });
  it("is failing only when today's sends all failed", () => {
    expect(accountStatus({ ...ok, failedToday: 2 })).toBe("failing");
    expect(accountStatus({ ...ok, failedToday: 2, sentToday: 5 })).toBe("answering");
  });
});
