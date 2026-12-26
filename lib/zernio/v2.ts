import Zernio from "@zernio/node";

/**
 * Official SDK client for Zernio API v2 (`client.v2.*`). The key defaults to
 * ZERNIO_API_KEY; pass a workspace's stored key to act on that workspace.
 * Server-side only.
 */
export function zernioV2(apiKey: string | undefined = process.env.ZERNIO_API_KEY) {
  if (!apiKey) throw new Error("ZERNIO_API_KEY is not set");
  return new Zernio({ apiKey });
}
