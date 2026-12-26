import { matchKeywords } from "@/lib/utils/keyword-matcher";

type Candidate = {
  keywords: string[];
  matchAnyWord: boolean;
  wholeWordMatch: boolean;
  dmTriggerEnabled: boolean;
  storyReplyEnabled: boolean;
};

/**
 * Which campaigns answer an inbound DM. A story campaign only answers story
 * replies, and wins over a plain DM campaign so the person gets one answer.
 */
export function selectDmCampaigns<T extends Candidate>(
  automations: T[],
  { text, storyReply }: { text: string; storyReply: boolean }
) {
  const matches = automations.flatMap((automation) => {
    const result = automation.matchAnyWord
      ? { matched: true, matchedKeyword: null }
      : matchKeywords(text, automation.keywords, automation.wholeWordMatch);
    return result.matched ? [{ automation, matchedKeyword: result.matchedKeyword }] : [];
  });
  if (storyReply) {
    const story = matches.filter((m) => m.automation.storyReplyEnabled);
    if (story.length > 0) return story;
  }
  return matches.filter((m) => m.automation.dmTriggerEnabled);
}
