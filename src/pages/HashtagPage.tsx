import { useSeoMeta } from '@unhead/react';
import { useParams } from 'react-router-dom';
import { Hash } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Timeline } from '@/components/feed/Timeline';
import { useFeed } from '@/hooks/useFeed';

const HashtagPage = () => {
  const { hashtag = '' } = useParams<{ hashtag: string }>();
  const tag = hashtag.toLowerCase();

  useSeoMeta({
    title: `#${tag} — ChirpNest`,
    description: `Recent chirps tagged #${tag} on Nostr.`,
  });

  const feed = useFeed({
    key: ['hashtag', tag],
    filter: { kinds: [1], '#t': [tag] },
    enabled: tag.length > 0,
    limit: 30,
  });

  return (
    <AppLayout
      title={
        <span className="flex items-center gap-2">
          <Hash className="h-5 w-5 text-primary" />
          {tag}
        </span>
      }
    >
      <Timeline query={feed} />
    </AppLayout>
  );
};

export default HashtagPage;
