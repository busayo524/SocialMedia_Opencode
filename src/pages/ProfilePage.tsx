import { useMemo } from 'react';
import { useSeoMeta } from '@unhead/react';
import { Link } from 'react-router-dom';
import { nip19 } from 'nostr-tools';
import { ArrowLeft, CalendarDays, Globe } from 'lucide-react';
import { useNostr } from '@nostrify/react';
import { useQuery } from '@tanstack/react-query';
import type { NostrMetadata } from '@nostrify/nostrify';
import { AppLayout } from '@/components/layout/AppLayout';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Timeline } from '@/components/feed/Timeline';
import { FollowButton } from '@/components/feed/FollowButton';
import { useFeed } from '@/hooks/useFeed';
import { useAuthor } from '@/hooks/useAuthor';
import { useFollowList } from '@/hooks/useFollowList';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { genUserName } from '@/lib/genUserName';
import { sanitizeUrl } from '@/lib/sanitizeUrl';
import { NoteContent } from '@/components/NoteContent';
import type { NostrEvent } from '@nostrify/nostrify';
import { cn } from '@/lib/utils';

interface ProfilePageProps {
  pubkey: string;
  /** Optional preferred relays from nprofile. */
  relays?: string[];
}

export function ProfilePage({ pubkey }: ProfilePageProps) {
  const author = useAuthor(pubkey);
  const metadata = author.data?.metadata;
  const profileEvent = author.data?.event;
  const followList = useFollowList(pubkey);
  const { user } = useCurrentUser();
  const { nostr } = useNostr();

  // Count followers (kind 3 events that p-tag this user). This is approximate.
  const followersQuery = useQuery({
    queryKey: ['followers-count', pubkey],
    staleTime: 5 * 60_000,
    queryFn: async ({ signal }) => {
      const events = await nostr.query(
        [{ kinds: [3], '#p': [pubkey], limit: 500 }],
        { signal: AbortSignal.any([signal, AbortSignal.timeout(4000)]) },
      );
      const authors = new Set(events.map((e) => e.pubkey));
      return authors.size;
    },
  });

  const displayName =
    metadata?.display_name || metadata?.name || genUserName(pubkey);
  const handle = metadata?.name ? `@${metadata.name}` : '';
  const npub = useMemo(() => nip19.npubEncode(pubkey), [pubkey]);

  useSeoMeta({
    title: `${displayName} (${handle || npub.slice(0, 12)}) — ChirpNest`,
    description: metadata?.about ?? `${displayName}'s chirps on Nostr.`,
  });

  const notesFeed = useFeed({
    key: ['profile-notes', pubkey],
    filter: { kinds: [1, 6], authors: [pubkey] },
    limit: 30,
  });

  const repliesFeed = useFeed({
    key: ['profile-replies', pubkey],
    filter: { kinds: [1], authors: [pubkey] },
    limit: 30,
  });

  const mediaFeed = useFeed({
    key: ['profile-media', pubkey],
    filter: { kinds: [1], authors: [pubkey] },
    limit: 30,
  });

  const banner = sanitizeUrl(metadata?.banner);
  const picture = sanitizeUrl(metadata?.picture);
  const website = sanitizeUrl(metadata?.website);
  const isSelf = user?.pubkey === pubkey;
  const joinedDate = profileEvent
    ? new Date(profileEvent.created_at * 1000).toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      })
    : null;

  return (
    <AppLayout
      title={
        <div className="flex items-center gap-2">
          <Link to="/" aria-label="Back" className="rounded-full p-2 hover:bg-muted">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex flex-col">
            <span>{displayName}</span>
          </div>
        </div>
      }
    >
      {/* Banner */}
      <div className="aspect-[3/1] w-full overflow-hidden bg-muted">
        {banner ? (
          <img src={banner} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-primary/60 via-primary/30 to-accent" />
        )}
      </div>

      <div className="relative px-4 pb-4">
        <div className="-mt-16 flex items-end justify-between">
          <Avatar className="h-32 w-32 border-4 border-background">
            <AvatarImage src={picture || undefined} alt="" />
            <AvatarFallback className="text-3xl">
              {displayName.slice(0, 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="mb-2 flex items-center gap-2">
            {isSelf ? (
              <Button variant="outline" className="rounded-full font-semibold" asChild>
                <Link to="/settings">Edit profile</Link>
              </Button>
            ) : (
              <FollowButton pubkey={pubkey} />
            )}
          </div>
        </div>

        <div className="mt-3">
          {author.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-4 w-24" />
            </div>
          ) : (
            <>
              <h2 className="text-xl font-bold">
                {displayName}
                {metadata?.nip05 && (
                  <span className="ml-1 text-primary" title="NIP-05 verified">✓</span>
                )}
              </h2>
              {handle && (
                <p className="text-sm text-muted-foreground">{handle}</p>
              )}
              {metadata?.about && (
                <div className="mt-3 text-[15px]">
                  <NoteContent
                    event={
                      {
                        kind: 1,
                        content: metadata.about,
                        tags: [],
                        pubkey,
                        id: '',
                        created_at: 0,
                        sig: '',
                      } as NostrEvent
                    }
                    disableEmbeds
                  />
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {website && (
                  <a
                    href={website}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-primary hover:underline"
                  >
                    <Globe className="h-4 w-4" />
                    {website.replace(/^https?:\/\//, '')}
                  </a>
                )}
                {joinedDate && (
                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-4 w-4" />
                    Profile updated {joinedDate}
                  </span>
                )}
              </div>
              <div className="mt-3 flex gap-4 text-sm">
                <StatChip label="Following" value={followList.data?.pubkeys.length} loading={followList.isLoading} />
                <StatChip label="Followers" value={followersQuery.data} loading={followersQuery.isLoading} />
              </div>
              <details className="mt-3 group">
                <summary className="cursor-pointer list-none text-xs text-muted-foreground hover:underline">
                  Show public key
                </summary>
                <p className="mt-1 break-all rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">
                  {npub}
                </p>
              </details>
            </>
          )}
        </div>
      </div>

      <Tabs defaultValue="notes">
        <TabsList className="grid h-12 w-full grid-cols-3 rounded-none border-b bg-background p-0">
          <ProfileTab value="notes" label="Chirps" />
          <ProfileTab value="replies" label="Replies" />
          <ProfileTab value="media" label="Media" />
        </TabsList>
        <TabsContent value="notes" className="m-0">
          <Timeline query={notesFeed} unwrapReposts />
        </TabsContent>
        <TabsContent value="replies" className="m-0">
          <Timeline query={repliesFeed} />
        </TabsContent>
        <TabsContent value="media" className="m-0">
          <Timeline
            query={mediaFeed}
            emptyState={
              <Card className="border-dashed">
                <CardContent className="py-12 text-center">
                  <p className="text-muted-foreground">No media chirps yet.</p>
                </CardContent>
              </Card>
            }
          />
        </TabsContent>
      </Tabs>
    </AppLayout>
  );
}

function ProfileTab({ value, label }: { value: string; label: string }) {
  return (
    <TabsTrigger
      value={value}
      className={cn(
        'h-full rounded-none border-b-2 border-transparent bg-transparent text-base font-medium',
        'data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:font-bold data-[state=active]:shadow-none',
      )}
    >
      {label}
    </TabsTrigger>
  );
}

function StatChip({ label, value, loading }: { label: string; value: number | undefined; loading: boolean }) {
  return (
    <div className="flex items-baseline gap-1">
      {loading ? (
        <Skeleton className="h-4 w-8" />
      ) : (
        <span className="font-semibold">{value ?? 0}</span>
      )}
      <span className="text-muted-foreground">{label}</span>
    </div>
  );
}

interface ProfilePageWrapperProps {
  pubkey: string;
  relays?: string[];
}

export default function ProfilePageDefault(props: ProfilePageWrapperProps) {
  return <ProfilePage {...props} />;
}
