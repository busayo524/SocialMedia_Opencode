import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { nip19 } from 'nostr-tools';
import { useQueryClient } from '@tanstack/react-query';
import type { NostrEvent } from '@nostrify/nostrify';
import {
  Heart,
  MessageCircle,
  Repeat2,
  Share,
  MoreHorizontal,
  Zap,
  Repeat,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthor } from '@/hooks/useAuthor';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { useEventEngagement } from '@/hooks/useEventEngagement';
import { useToast } from '@/hooks/useToast';
import { NoteContent } from '@/components/NoteContent';
import { ComposeBox } from '@/components/feed/ComposeBox';
import { genUserName } from '@/lib/genUserName';
import { sanitizeUrl } from '@/lib/sanitizeUrl';
import { cn } from '@/lib/utils';

interface PostCardProps {
  event: NostrEvent;
  /** When true, render in a more detailed, conversation-thread view (larger text, no border). */
  detail?: boolean;
  /** When true, do not link the card itself (e.g. when already on the note page). */
  disableNavigation?: boolean;
  /** When the post was lifted from a kind 6 repost, show a "reposted by" header. */
  repostedBy?: string;
  className?: string;
}

function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() / 1000 - ts);
  if (diff < 60) return `${Math.floor(diff)}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d`;
  const d = new Date(ts * 1000);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  if (n < 1_000_000) return Math.floor(n / 1000) + 'K';
  return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
}

export function PostCard({
  event,
  detail = false,
  disableNavigation = false,
  repostedBy,
  className,
}: PostCardProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useCurrentUser();
  const { mutateAsync: publish } = useNostrPublish();
  const { toast } = useToast();
  const author = useAuthor(event.pubkey);
  const reposterAuthor = useAuthor(repostedBy);
  const engagement = useEventEngagement(event.id, event.pubkey);
  const e = engagement.data;

  const [replyOpen, setReplyOpen] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);

  const metadata = author.data?.metadata;
  const displayName =
    metadata?.display_name || metadata?.name || genUserName(event.pubkey);
  const handle = metadata?.name ? `@${metadata.name}` : '';
  const verified = Boolean(metadata?.nip05);

  const nevent = useMemo(
    () =>
      nip19.neventEncode({
        id: event.id,
        author: event.pubkey,
        kind: event.kind,
      }),
    [event.id, event.pubkey, event.kind],
  );
  const noteUrl = `/${nevent}`;
  const profileUrl = `/${nip19.npubEncode(event.pubkey)}`;

  const liked = e?.myReaction && e.myReaction !== '-' && e.myReaction !== '👎';
  const reposted = Boolean(e?.myRepostId);

  const onCardClick = (ev: React.MouseEvent) => {
    if (disableNavigation || detail) return;
    // Avoid navigation when clicking on inner interactive elements.
    const target = ev.target as HTMLElement;
    if (target.closest('a, button, input, textarea, [role="button"], [role="menuitem"], [data-nocard]')) {
      return;
    }
    navigate(noteUrl);
  };

  const requireUser = (): boolean => {
    if (user) return true;
    toast({ title: 'Log in to interact', description: 'Join ChirpNest to react, repost, and reply.' });
    return false;
  };

  const onLike = async () => {
    if (!requireUser() || !user) return;
    try {
      await publish({
        kind: 7,
        content: '+',
        tags: [
          ['e', event.id, ''],
          ['p', event.pubkey],
          ['k', String(event.kind)],
        ],
      });
      queryClient.invalidateQueries({ queryKey: ['engagement', event.id] });
    } catch (err) {
      toast({
        title: 'Reaction failed',
        description: err instanceof Error ? err.message : 'Try again',
        variant: 'destructive',
      });
    }
  };

  const onRepost = async () => {
    if (!requireUser() || !user) return;
    try {
      await publish({
        kind: 6,
        content: JSON.stringify(event),
        tags: [
          ['e', event.id, ''],
          ['p', event.pubkey],
        ],
      });
      queryClient.invalidateQueries({ queryKey: ['engagement', event.id] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      toast({ title: 'Reposted' });
    } catch (err) {
      toast({
        title: 'Repost failed',
        description: err instanceof Error ? err.message : 'Try again',
        variant: 'destructive',
      });
    }
  };

  const onShare = async () => {
    const url = `${window.location.origin}${noteUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({ url, title: 'Chirp from ChirpNest' });
      } else {
        await navigator.clipboard.writeText(url);
        toast({ title: 'Link copied' });
      }
    } catch {
      // user cancelled
    }
  };

  const onCopyId = async () => {
    try {
      await navigator.clipboard.writeText(nevent);
      toast({ title: 'Event id copied' });
    } catch {
      // ignore
    }
  };

  const reposterName = reposterAuthor.data?.metadata?.display_name
    || reposterAuthor.data?.metadata?.name
    || (repostedBy ? genUserName(repostedBy) : '');

  return (
    <article
      className={cn(
        'relative cursor-pointer border-b px-4 py-3 transition hover:bg-muted/40',
        detail && 'cursor-default hover:bg-transparent',
        className,
      )}
      onClick={onCardClick}
    >
      {repostedBy && (
        <Link
          to={`/${nip19.npubEncode(repostedBy)}`}
          className="ml-12 mb-1 flex items-center gap-2 text-xs font-medium text-muted-foreground hover:underline"
        >
          <Repeat className="h-3.5 w-3.5" />
          <span>{reposterName} reposted</span>
        </Link>
      )}

      <div className={cn('flex gap-3', detail && 'flex-col gap-2')}>
        {!detail && (
          <Link to={profileUrl} className="shrink-0">
            <Avatar className="h-10 w-10">
              <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
              <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
            </Avatar>
          </Link>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {detail ? (
            <div className="flex items-start gap-3">
              <Link to={profileUrl} className="shrink-0">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
                  <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
                </Avatar>
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link
                  to={profileUrl}
                  className="truncate font-bold hover:underline"
                >
                  {displayName}
                  {verified && (
                    <span className="ml-1 text-primary" title="NIP-05 verified">✓</span>
                  )}
                </Link>
                {handle && (
                  <span className="truncate text-sm text-muted-foreground">{handle}</span>
                )}
              </div>
              <PostMenu onCopyId={onCopyId} eventId={event.id} />
            </div>
          ) : (
            <div className="flex items-center gap-1 text-sm">
              <Link
                to={profileUrl}
                className="truncate font-semibold hover:underline"
              >
                {displayName}
              </Link>
              {verified && (
                <span className="text-primary" title="NIP-05 verified">✓</span>
              )}
              {handle && (
                <span className="truncate text-muted-foreground">{handle}</span>
              )}
              <span className="text-muted-foreground">·</span>
              <Link to={noteUrl} className="text-muted-foreground hover:underline">
                {formatRelativeTime(event.created_at)}
              </Link>
              <div className="ml-auto" data-nocard>
                <PostMenu onCopyId={onCopyId} eventId={event.id} />
              </div>
            </div>
          )}

          <div className={cn('mt-1', detail ? 'text-lg' : 'text-[15px]')}>
            <NoteContent event={event} />
          </div>

          {detail && (
            <div className="mt-3 text-sm text-muted-foreground">
              {new Date(event.created_at * 1000).toLocaleString(undefined, {
                hour: 'numeric',
                minute: '2-digit',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </div>
          )}

          <div
            className="mt-3 flex max-w-md items-center justify-between text-muted-foreground"
            data-nocard
          >
            <ActionButton
              icon={<MessageCircle className="h-[18px] w-[18px]" />}
              label="Reply"
              count={e?.replies}
              hoverColor="text-primary"
              hoverBg="hover:bg-primary/10"
              onClick={() => requireUser() && setReplyOpen(true)}
            />
            <ActionButton
              icon={<Repeat2 className="h-[18px] w-[18px]" />}
              label="Repost"
              count={e?.reposts}
              hoverColor="text-green-500"
              hoverBg="hover:bg-green-500/10"
              active={reposted}
              activeColor="text-green-500"
              menu={
                <>
                  <DropdownMenuItem onClick={onRepost}>
                    <Repeat2 className="mr-2 h-4 w-4" />
                    Repost
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => requireUser() && setQuoteOpen(true)}>
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Quote chirp
                  </DropdownMenuItem>
                </>
              }
            />
            <ActionButton
              icon={<Heart className={cn('h-[18px] w-[18px]', liked && 'fill-current')} />}
              label="Like"
              count={e?.reactions.positive}
              hoverColor="text-rose-500"
              hoverBg="hover:bg-rose-500/10"
              active={Boolean(liked)}
              activeColor="text-rose-500"
              onClick={onLike}
            />
            <ActionButton
              icon={<Zap className="h-[18px] w-[18px]" />}
              label="Zap"
              count={e?.zaps.sats}
              hoverColor="text-amber-500"
              hoverBg="hover:bg-amber-500/10"
              onClick={() => toast({ title: 'Zaps coming soon', description: 'Connect a Lightning wallet in a future update.' })}
            />
            <ActionButton
              icon={<Share className="h-[18px] w-[18px]" />}
              label="Share"
              hoverColor="text-primary"
              hoverBg="hover:bg-primary/10"
              onClick={onShare}
            />
          </div>
        </div>
      </div>

      <Dialog open={replyOpen} onOpenChange={setReplyOpen}>
        <DialogContent className="max-w-xl p-0">
          <DialogTitle className="sr-only">Reply</DialogTitle>
          <div className="border-b px-4 py-3">
            <div className="flex gap-3">
              <Avatar className="h-10 w-10 shrink-0">
                <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
                <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-sm">
                  <span className="font-semibold">{displayName}</span>
                  {handle && <span className="text-muted-foreground">{handle}</span>}
                </div>
                <div className="line-clamp-4 text-sm text-muted-foreground">{event.content}</div>
                <div className="mt-2 text-sm text-muted-foreground">
                  Replying to <span className="text-primary">{handle || displayName}</span>
                </div>
              </div>
            </div>
          </div>
          <ComposeBox
            replyTo={event}
            autoFocus
            compact
            placeholder="Chirp your reply"
            onPublished={() => setReplyOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={quoteOpen} onOpenChange={setQuoteOpen}>
        <DialogContent className="max-w-xl p-0">
          <DialogTitle className="sr-only">Quote chirp</DialogTitle>
          <ComposeBox
            quote={event}
            autoFocus
            compact
            placeholder="Add a comment"
            onPublished={() => setQuoteOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </article>
  );
}

interface ActionButtonProps {
  icon: React.ReactNode;
  label: string;
  count?: number;
  hoverColor: string;
  hoverBg: string;
  active?: boolean;
  activeColor?: string;
  onClick?: () => void;
  menu?: React.ReactNode;
}

function ActionButton({
  icon,
  label,
  count,
  hoverColor,
  hoverBg,
  active,
  activeColor,
  onClick,
  menu,
}: ActionButtonProps) {
  const inner = (
    <div className={cn('group flex items-center gap-1 text-xs', active && activeColor)}>
      <div
        className={cn(
          'rounded-full p-2 transition group-hover:text-current',
          hoverBg,
          `group-hover:${hoverColor}`,
        )}
      >
        {icon}
      </div>
      {typeof count === 'number' && count > 0 && (
        <span className={cn('tabular-nums', `group-hover:${hoverColor}`)}>
          {formatCount(count)}
        </span>
      )}
    </div>
  );

  if (menu) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className="-m-1 p-1"
          >
            {inner}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">{menu}</DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className="-m-1 p-1"
    >
      {inner}
    </button>
  );
}

function PostMenu({ onCopyId, eventId }: { onCopyId: () => void; eventId: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="More"
          className="h-8 w-8 rounded-full text-muted-foreground hover:bg-primary/10 hover:text-primary"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onCopyId}>Copy event id</DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            navigator.clipboard.writeText(`${window.location.origin}/${eventId}`)
          }
        >
          Copy link
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
