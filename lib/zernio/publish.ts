import { prisma } from "@/lib/db/client";
import { decryptToken } from "@/lib/meta/oauth";
import { zernioRequest } from "@/lib/zernio/client";

export type PublishFormat = "feed" | "story";

export function mediaTypeFor(url: string): "image" | "video" {
  return /\.(mp4|mov|m4v|webm|mpeg|avi)(\?|#|$)/i.test(url) ? "video" : "image";
}

/**
 * Hand the post to Zernio's scheduler. It is always scheduled, never published
 * inline: a video can take longer to publish than a request is allowed to run.
 */
export async function createZernioPost({ apiKey, accountId, idempotencyKey, mediaUrl, format, caption, scheduledFor }: {
  apiKey: string;
  accountId: string;
  idempotencyKey: string;
  mediaUrl: string;
  format: PublishFormat;
  caption: string;
  scheduledFor?: Date | null;
}): Promise<string> {
  const soon = new Date(Date.now() + 60_000);
  const result = await zernioRequest<{ post?: { _id?: string } }>({
    apiKey,
    path: "/posts",
    method: "POST",
    idempotencyKey,
    body: {
      content: caption,
      mediaItems: [{ type: mediaTypeFor(mediaUrl), url: mediaUrl }],
      platforms: [{
        platform: "instagram",
        accountId,
        ...(format === "story" ? { platformSpecificData: { contentType: "story" } } : {}),
      }],
      scheduledFor: (scheduledFor && scheduledFor > soon ? scheduledFor : soon).toISOString(),
    },
  });
  if (!result.post?._id) throw new Error("Zernio did not return the post");
  return result.post._id;
}

type RemotePost = {
  post?: {
    status?: string;
    platforms?: {
      platform: string;
      status?: string;
      platformPostId?: string;
      platformPostUrl?: string;
      errorMessage?: string;
    }[];
  };
};

/**
 * Bind campaigns to the posts Instagram has published since. Runs on the cron
 * sweep and when a comment arrives, so it only queries campaigns that are due
 * and never throws: a Zernio outage must not stop comments being answered.
 */
export async function attachPublishedPosts(instagramAccountId?: string): Promise<void> {
  const pending = await prisma.automation.findMany({
    where: {
      zernioPostId: { not: null },
      postId: null,
      publishError: null,
      publishAt: { lte: new Date() },
      ...(instagramAccountId ? { instagramAccountId } : {}),
    },
    select: { id: true, zernioPostId: true, storyReplyEnabled: true, workspaceId: true },
    take: 20,
  });

  for (const campaign of pending) {
    try {
      const connection = await prisma.zernioConnection.findUnique({ where: { workspaceId: campaign.workspaceId } });
      if (!connection) continue;
      const { post } = await zernioRequest<RemotePost>({
        apiKey: decryptToken(connection.apiKey),
        path: `/posts/${encodeURIComponent(campaign.zernioPostId!)}`,
      });
      const target = post?.platforms?.find((p) => p.platform === "instagram");
      if (!target) continue;

      if (target.status === "failed" || post?.status === "failed" || post?.status === "cancelled") {
        await prisma.automation.update({
          where: { id: campaign.id },
          data: { isActive: false, publishError: target.errorMessage || "The post was not published." },
        });
      } else if (target.status === "published" && campaign.storyReplyEnabled) {
        // A story campaign answers replies, so there is no post to bind.
        await prisma.automation.update({ where: { id: campaign.id }, data: { zernioPostId: null } });
      } else if (target.status === "published" && target.platformPostId) {
        await prisma.automation.update({
          where: { id: campaign.id },
          data: { postId: target.platformPostId, postUrl: target.platformPostUrl || null, zernioPostId: null },
        });
      }
    } catch (error) {
      console.error("[publish] could not check the post", campaign.id, error instanceof Error ? error.message : error);
    }
  }
}
