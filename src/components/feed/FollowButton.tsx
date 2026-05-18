import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useFollowList } from '@/hooks/useFollowList';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';

interface FollowButtonProps {
  pubkey: string;
  size?: 'sm' | 'default';
  className?: string;
}

export function FollowButton({ pubkey, size = 'default', className }: FollowButtonProps) {
  const { user } = useCurrentUser();
  const { data, isLoading } = useFollowList(user?.pubkey);
  const { mutateAsync: publish, isPending } = useNostrPublish();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const following = data?.pubkeys.includes(pubkey) ?? false;
  const isSelf = user?.pubkey === pubkey;

  if (!user || isSelf) return null;

  const toggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      const current = data?.event;
      const existing = current?.tags ?? [];

      // Carry over all non-p tags + existing p tags except the toggled pubkey
      const nonP = existing.filter(([n]) => n !== 'p');
      const otherP = existing.filter(([n, v]) => n === 'p' && v !== pubkey);
      const nextTags = following
        ? [...nonP, ...otherP]
        : [...nonP, ...otherP, ['p', pubkey]];

      await publish({
        kind: 3,
        content: current?.content ?? '',
        tags: nextTags,
      });
      queryClient.invalidateQueries({ queryKey: ['follow-list', user.pubkey] });
      toast({
        title: following ? 'Unfollowed' : 'Following',
      });
    } catch (err) {
      toast({
        title: 'Could not update follow list',
        description: err instanceof Error ? err.message : 'Try again',
        variant: 'destructive',
      });
    }
  };

  return (
    <Button
      variant={following ? 'outline' : 'default'}
      size={size === 'sm' ? 'sm' : 'default'}
      onClick={toggle}
      disabled={isLoading || isPending}
      className={cn(
        'rounded-full font-semibold',
        following && 'hover:border-destructive hover:bg-destructive/10 hover:text-destructive',
        className,
      )}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : following ? (
        <>
          <span className="group-hover:hidden">Following</span>
        </>
      ) : (
        'Follow'
      )}
    </Button>
  );
}
