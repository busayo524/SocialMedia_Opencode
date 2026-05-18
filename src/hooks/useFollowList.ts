import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';

/** Returns the pubkeys this user is following (NIP-02 kind 3 contact list). */
export function useFollowList(pubkey: string | undefined) {
  const { nostr } = useNostr();

  return useQuery({
    queryKey: ['follow-list', pubkey ?? ''],
    enabled: Boolean(pubkey),
    queryFn: async ({ signal }) => {
      if (!pubkey) return { pubkeys: [] as string[], event: undefined };

      const [event] = await nostr.query(
        [{ kinds: [3], authors: [pubkey], limit: 1 }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]) },
      );

      if (!event) return { pubkeys: [] as string[], event: undefined };

      const pubkeys = Array.from(
        new Set(
          event.tags
            .filter(([n, v]) => n === 'p' && typeof v === 'string' && /^[0-9a-f]{64}$/i.test(v))
            .map(([, v]) => v),
        ),
      );

      return { pubkeys, event };
    },
    staleTime: 60_000,
  });
}
