import { useSeoMeta } from '@unhead/react';
import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Timeline } from '@/components/feed/Timeline';
import { ComposeBox } from '@/components/feed/ComposeBox';
import { useFeed } from '@/hooks/useFeed';
import { useFollowList } from '@/hooks/useFollowList';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { Card, CardContent } from '@/components/ui/card';
import { LoginArea } from '@/components/auth/LoginArea';

const Index = () => {
  useSeoMeta({
    title: 'ChirpNest — A Nostr microblog',
    description:
      'A Twitter-style microblog on Nostr. Post short chirps, reply, repost, and follow people in a decentralized timeline.',
  });

  const { user } = useCurrentUser();
  const followQuery = useFollowList(user?.pubkey);
  const [tab, setTab] = useState<'foryou' | 'following'>(user ? 'following' : 'foryou');

  const followingFeed = useFeed({
    key: ['following', user?.pubkey ?? '', String((followQuery.data?.pubkeys ?? []).length)],
    filter: {
      kinds: [1, 6],
      authors: followQuery.data?.pubkeys ?? [],
    },
    enabled: Boolean(user) && tab === 'following' && (followQuery.data?.pubkeys.length ?? 0) > 0,
    limit: 30,
  });

  const forYouFeed = useFeed({
    key: ['for-you'],
    filter: { kinds: [1, 6] },
    enabled: tab === 'foryou',
    limit: 30,
  });

  return (
    <AppLayout title="Home">
      <Tabs value={tab} onValueChange={(v) => setTab(v as 'foryou' | 'following')}>
        <TabsList className="grid h-12 w-full grid-cols-2 rounded-none border-b bg-background p-0">
          <TabsTrigger
            value="foryou"
            className="h-full rounded-none border-b-2 border-transparent bg-transparent text-base font-medium data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-bold data-[state=active]:shadow-none"
          >
            For You
          </TabsTrigger>
          <TabsTrigger
            value="following"
            className="h-full rounded-none border-b-2 border-transparent bg-transparent text-base font-medium data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-bold data-[state=active]:shadow-none"
          >
            Following
          </TabsTrigger>
        </TabsList>

        {user && <ComposeBox />}
        {!user && (
          <div className="border-b p-6">
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
                <Sparkles className="h-8 w-8 text-primary" />
                <h2 className="text-xl font-bold">Join the conversation</h2>
                <p className="max-w-sm text-sm text-muted-foreground">
                  ChirpNest runs on Nostr. Sign in with a key or a NIP-07 extension to chirp,
                  reply, and follow.
                </p>
                <LoginArea />
              </CardContent>
            </Card>
          </div>
        )}

        <TabsContent value="foryou" className="m-0">
          <Timeline query={forYouFeed} unwrapReposts />
        </TabsContent>

        <TabsContent value="following" className="m-0">
          {user && (followQuery.data?.pubkeys.length ?? 0) === 0 ? (
            <div className="p-6">
              <Card className="border-dashed">
                <CardContent className="py-12 text-center">
                  <p className="mx-auto max-w-sm text-muted-foreground">
                    You're not following anyone yet. Switch to <strong>For You</strong> and tap
                    Follow on people you like — they'll show up here.
                  </p>
                </CardContent>
              </Card>
            </div>
          ) : (
            <Timeline query={followingFeed} unwrapReposts />
          )}
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
};

export default Index;
