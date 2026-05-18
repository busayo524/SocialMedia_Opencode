import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';
import type { NostrEvent } from '@nostrify/nostrify';
import { useCurrentUser } from './useCurrentUser';

export interface EventEngagement {
  replies: number;
  reposts: number;
  reactions: { positive: number; negative: number; counts: Record<string, number> };
  zaps: { count: number; sats: number };
  /** User-specific (when logged in): reaction content the user gave, repost event id, etc. */
  myReaction?: string;
  myRepostId?: string;
}

const DEFAULT: EventEngagement = {
  replies: 0,
  reposts: 0,
  reactions: { positive: 0, negative: 0, counts: {} },
  zaps: { count: 0, sats: 0 },
};

/** Parse a NIP-57 zap receipt (kind 9735) and return the amount in sats. */
function parseZapAmount(event: NostrEvent): number {
  try {
    const desc = event.tags.find(([n]) => n === 'description')?.[1];
    if (!desc) return 0;
    const request = JSON.parse(desc) as NostrEvent;
    const amountTag = request.tags?.find(([n]) => n === 'amount')?.[1];
    if (!amountTag) return 0;
    const msats = parseInt(amountTag, 10);
    if (!Number.isFinite(msats) || msats <= 0) return 0;
    return Math.floor(msats / 1000);
  } catch {
    return 0;
  }
}

/** Fetch reaction/repost/reply/zap counts for one event. */
export function useEventEngagement(eventId: string | undefined, authorPubkey?: string) {
  const { nostr } = useNostr();
  const { user } = useCurrentUser();

  return useQuery<EventEngagement>({
    queryKey: ['engagement', eventId ?? '', user?.pubkey ?? ''],
    enabled: Boolean(eventId),
    queryFn: async ({ signal }) => {
      if (!eventId) return DEFAULT;

      // Single combined filter: kinds 1, 6, 7, 9735, 1111 — anything tagging this event.
      const events = await nostr.query(
        [{ kinds: [1, 6, 7, 1111, 9735], '#e': [eventId], limit: 500 }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) },
      );

      const result: EventEngagement = {
        replies: 0,
        reposts: 0,
        reactions: { positive: 0, negative: 0, counts: {} },
        zaps: { count: 0, sats: 0 },
      };

      for (const ev of events) {
        switch (ev.kind) {
          case 1: {
            // Only count notes that meaningfully reply to this event (e tag with appropriate marker).
            const eTags = ev.tags.filter(([n]) => n === 'e');
            const referencesThis = eTags.some(([, v, , marker]) =>
              v === eventId && (marker === 'reply' || marker === 'root' || !marker),
            );
            if (referencesThis) result.replies += 1;
            break;
          }
          case 1111: {
            // NIP-22 comments
            const refsThis = ev.tags.some(([n, v]) => (n === 'e' || n === 'E') && v === eventId);
            if (refsThis) result.replies += 1;
            break;
          }
          case 6: {
            result.reposts += 1;
            if (user && ev.pubkey === user.pubkey) result.myRepostId = ev.id;
            break;
          }
          case 7: {
            const content = ev.content || '+';
            const isPositive = content === '+' || content === '' || (!content.startsWith('-') && content !== '👎');
            if (isPositive) result.reactions.positive += 1;
            else result.reactions.negative += 1;
            result.reactions.counts[content] = (result.reactions.counts[content] || 0) + 1;
            if (user && ev.pubkey === user.pubkey) result.myReaction = content;
            break;
          }
          case 9735: {
            // Only count zaps targeted at this event (zaps may also go to the author).
            const refsThis = ev.tags.some(([n, v]) => n === 'e' && v === eventId);
            if (refsThis) {
              result.zaps.count += 1;
              result.zaps.sats += parseZapAmount(ev);
            }
            break;
          }
        }
      }

      // Avoid unused warning for authorPubkey; reserved for future zap-to-author lookups.
      void authorPubkey;

      return result;
    },
    staleTime: 30_000,
  });
}
