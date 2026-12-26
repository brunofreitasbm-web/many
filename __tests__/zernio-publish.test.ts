import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ findMany: vi.fn(), update: vi.fn(), connection: vi.fn() }));
vi.mock('@/lib/db/client', () => ({ prisma: { automation: { findMany: db.findMany, update: db.update }, zernioConnection: { findUnique: db.connection } } }));
vi.mock('@/lib/meta/oauth', () => ({ decryptToken: () => 'key' }));

import { attachPublishedPosts, createZernioPost, mediaTypeFor } from '@/lib/zernio/publish';

const request = vi.fn();
vi.stubGlobal('fetch', request);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const pending = { id: 'c1', zernioPostId: 'zp1', storyReplyEnabled: false, workspaceId: 'w1' };
const post = (platform: object, status = 'published') => json({ post: { _id: 'zp1', status, platforms: [{ platform: 'instagram', ...platform }] } });

beforeEach(() => {
  vi.clearAllMocks();
  db.connection.mockResolvedValue({ apiKey: 'encrypted' });
  db.findMany.mockResolvedValue([pending]);
});

describe('publishing with a campaign', () => {
  it('always schedules, so the request never waits for Instagram', async () => {
    request.mockResolvedValue(json({ post: { _id: 'zp1' } }, 201));
    const before = Date.now();
    await expect(createZernioPost({ apiKey: 'key', accountId: 'za1', idempotencyKey: 'once', mediaUrl: 'https://cdn.test/a.jpg', format: 'story', caption: 'oi' })).resolves.toBe('zp1');
    const [url, init] = request.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(url).toBe('https://zernio.com/api/v1/posts');
    expect(init.headers['Idempotency-Key']).toBe('once');
    expect(body.publishNow).toBeUndefined();
    expect(Date.parse(body.scheduledFor)).toBeGreaterThan(before);
    expect(body.mediaItems).toEqual([{ type: 'image', url: 'https://cdn.test/a.jpg' }]);
    expect(body.platforms).toEqual([{ platform: 'instagram', accountId: 'za1', platformSpecificData: { contentType: 'story' } }]);
  });
  it('reads the media type from the address', () => {
    expect(mediaTypeFor('https://cdn.test/a.MP4?sig=1')).toBe('video');
    expect(mediaTypeFor('https://cdn.test/a.png')).toBe('image');
  });
  it('binds the campaign to the post once Instagram has it', async () => {
    request.mockResolvedValue(post({ status: 'published', platformPostId: 'media1', platformPostUrl: 'https://instagram.com/p/x' }));
    await attachPublishedPosts();
    expect(db.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { postId: 'media1', postUrl: 'https://instagram.com/p/x', zernioPostId: null } });
  });
  it('leaves a post that is still waiting alone', async () => {
    request.mockResolvedValue(post({ status: 'pending' }, 'scheduled'));
    await attachPublishedPosts();
    expect(db.update).not.toHaveBeenCalled();
  });
  it('pauses the campaign and keeps the reason when publishing fails', async () => {
    request.mockResolvedValue(post({ status: 'failed', errorMessage: 'Aspect ratio not allowed' }, 'failed'));
    await attachPublishedPosts();
    expect(db.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { isActive: false, publishError: 'Aspect ratio not allowed' } });
  });
  it('does not fail the caller when Zernio is down', async () => {
    request.mockResolvedValue(json({}, 500));
    await expect(attachPublishedPosts()).resolves.toBeUndefined();
  });
});
