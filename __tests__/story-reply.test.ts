import { describe, expect, it } from 'vitest';
import { normalizeZernioEvent } from '@/lib/zernio/normalize-event';
import { parseMessageEvents } from '@/lib/meta/webhook';
import { selectDmCampaigns } from '@/lib/automation/dm-trigger';

const account = { zernioAccountId: 'za1', instagramId: 'ig1' };
const message = { platformMessageId: 'mid', direction: 'incoming', text: 'QUERO', sender: { id: 'person1' } };
const zernio = (metadata?: object) => normalizeZernioEvent({ account, payload: { id: 'e', event: 'message.received', account: { id: 'za1', platform: 'instagram' }, message, ...(metadata ? { metadata } : {}) } })!;

const campaign = (id: string, over: object) => ({ id, keywords: ['quero'], matchAnyWord: false, wholeWordMatch: true, dmTriggerEnabled: false, storyReplyEnabled: false, ...over });
const story = campaign('story', { storyReplyEnabled: true });
const dm = campaign('dm', { dmTriggerEnabled: true });
const ids = (list: { automation: { id: string } }[]) => list.map((m) => m.automation.id);

describe('story replies', () => {
  it('marks a Zernio story reply', () => {
    expect(parseMessageEvents(zernio({ storyReply: { storyId: 's1' } }))[0].storyReply).toBe(true);
    expect(parseMessageEvents(zernio())[0].storyReply).toBeUndefined();
  });
  it('marks a native Meta story reply', () => {
    const [event] = parseMessageEvents({ object: 'instagram', entry: [{ id: 'ig1', time: 0, messaging: [{ sender: { id: 'p' }, message: { mid: 'm', text: 'oi', reply_to: { story: { id: 's1' } } } }] }] });
    expect(event.storyReply).toBe(true);
  });
  it('never answers a plain DM with a story campaign', () => {
    expect(ids(selectDmCampaigns([story, dm], { text: 'quero', storyReply: false }))).toEqual(['dm']);
  });
  it('prefers the story campaign over the DM one, so only one answer goes out', () => {
    expect(ids(selectDmCampaigns([story, dm], { text: 'quero', storyReply: true }))).toEqual(['story']);
  });
  it('falls back to DM campaigns when no story campaign matches', () => {
    const other = campaign('story', { storyReplyEnabled: true, keywords: ['outra'] });
    expect(ids(selectDmCampaigns([other, dm], { text: 'quero', storyReply: true }))).toEqual(['dm']);
  });
});
