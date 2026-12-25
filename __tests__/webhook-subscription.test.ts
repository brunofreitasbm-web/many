import { afterEach, describe, expect, it, vi } from "vitest";
import { subscribeInstagramAccountToWebhooks } from "@/lib/meta/client";

afterEach(() => vi.unstubAllGlobals());

describe("subscribeInstagramAccountToWebhooks", () => {
  it.each([
    { unifiedLogin: true, host: "graph.facebook.com" },
    { unifiedLogin: false, host: "graph.instagram.com" },
  ])("subscribes to comments, DMs and button taps on $host", async ({ unifiedLogin, host }) => {
    const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
      async () => Response.json({ success: true })
    );
    vi.stubGlobal("fetch", fetchMock);

    await subscribeInstagramAccountToWebhooks("9001", {
      accessToken: "token",
      unifiedLogin,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url).host).toBe(host);
    // No "messaging_seen": it would message people who only read the DM.
    expect(JSON.parse(String(init.body)).subscribed_fields.sort()).toEqual([
      "comments",
      "messages",
      "messaging_postbacks",
    ]);
  });
});
