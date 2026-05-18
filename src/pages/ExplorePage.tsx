import { useSeoMeta } from '@unhead/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Timeline } from '@/components/feed/Timeline';
import { useFeed } from '@/hooks/useFeed';
import { TrendingHashtags } from '@/components/feed/TrendingHashtags';

const ExplorePage = () => {
  useSeoMeta({
    title: 'Explore — ChirpNest',
    description: 'Discover trending chirps and topics across the Nostr network.',
  });

  const feed = useFeed({
    key: ['explore'],
    filter: { kinds: [1] },
    limit: 30,
  });

  return (
    <AppLayout title="Explore">
      <div className="lg:hidden">
        <TrendingHashtags className="m-4" />
      </div>
      <Timeline query={feed} />
    </AppLayout>
  );
};

export default ExplorePage;
