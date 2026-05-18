import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Loader2, Smile, X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useAuthor } from '@/hooks/useAuthor';
import { useNostrPublish } from '@/hooks/useNostrPublish';
import { useUploadFile } from '@/hooks/useUploadFile';
import { useToast } from '@/hooks/useToast';
import { genUserName } from '@/lib/genUserName';
import { sanitizeUrl } from '@/lib/sanitizeUrl';
import { cn } from '@/lib/utils';
import type { NostrEvent } from '@nostrify/nostrify';

const MAX_LEN = 280;

interface ComposeBoxProps {
  /** When set, this post will be a reply with the proper NIP-10 tags. */
  replyTo?: NostrEvent;
  /** When set, this post mentions/quotes another event. */
  quote?: NostrEvent;
  /** Pre-fill placeholder. */
  placeholder?: string;
  /** Focus on mount. */
  autoFocus?: boolean;
  /** Compact (no border, no avatar column gap). */
  compact?: boolean;
  /** Called after a successful publish. */
  onPublished?: (event: NostrEvent) => void;
  className?: string;
}

export function ComposeBox({
  replyTo,
  quote,
  placeholder,
  autoFocus,
  compact = false,
  onPublished,
  className,
}: ComposeBoxProps) {
  const { user } = useCurrentUser();
  const author = useAuthor(user?.pubkey);
  const metadata = author.data?.metadata;
  const { mutateAsync: publish, isPending } = useNostrPublish();
  const { mutateAsync: uploadFile, isPending: isUploading } = useUploadFile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [content, setContent] = useState('');
  const [imageTags, setImageTags] = useState<string[][]>([]); // imeta tags array
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 320)}px`;
  }, [content]);

  if (!user) return null;

  const displayName =
    metadata?.display_name || metadata?.name || genUserName(user.pubkey);
  const trimmed = content.trim();
  const overLimit = [...trimmed].length > MAX_LEN;
  const canPost = !isPending && !isUploading && (trimmed.length > 0 || imageUrls.length > 0) && !overLimit;

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
          toast({
            title: 'Unsupported file',
            description: 'Only image and video files can be attached.',
            variant: 'destructive',
          });
          continue;
        }
        const tags = await uploadFile(file);
        const urlTag = tags.find((t) => t[0] === 'url');
        if (urlTag?.[1]) {
          setImageTags((prev) => [...prev, tags]);
          setImageUrls((prev) => [...prev, urlTag[1]]);
        }
      }
    } catch (e) {
      toast({
        title: 'Upload failed',
        description: e instanceof Error ? e.message : 'Could not upload file',
        variant: 'destructive',
      });
    }
  };

  const removeImage = (idx: number) => {
    setImageTags((prev) => prev.filter((_, i) => i !== idx));
    setImageUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildReplyTags = (): string[][] => {
    if (!replyTo) return [];
    const existingRoot = replyTo.tags.find(
      ([n, , , m]) => n === 'e' && m === 'root',
    );
    const tags: string[][] = [];
    if (existingRoot) {
      tags.push(['e', existingRoot[1], existingRoot[2] || '', 'root']);
      tags.push(['e', replyTo.id, '', 'reply']);
    } else {
      tags.push(['e', replyTo.id, '', 'root']);
    }
    // Carry over mentioned pubkeys
    const pSet = new Set<string>();
    pSet.add(replyTo.pubkey);
    for (const [n, v] of replyTo.tags) {
      if (n === 'p' && typeof v === 'string') pSet.add(v);
    }
    for (const pk of pSet) tags.push(['p', pk]);
    return tags;
  };

  const submit = async () => {
    if (!canPost) return;
    try {
      const tags: string[][] = [];

      // Reply tags
      tags.push(...buildReplyTags());

      // Quote tags
      let body = trimmed;
      if (quote) {
        tags.push(['q', quote.id, '', quote.pubkey]);
        tags.push(['p', quote.pubkey]);
        // Append the nevent link to content for clients that don't render q tags
        // (only if not already mentioned)
        if (!body.includes(quote.id.slice(0, 16))) {
          // We avoid adding noise; the q tag is sufficient for compliant clients.
        }
      }

      // Hashtags
      const hashtags = Array.from(body.matchAll(/(?:^|\s)#([\p{L}\p{N}_]+)/gu))
        .map((m) => m[1].toLowerCase())
        .filter((v, i, a) => a.indexOf(v) === i);
      for (const t of hashtags) tags.push(['t', t]);

      // Image imeta tags + URLs appended to content
      for (const imeta of imageTags) {
        // BlossomUploader returns [url, ...] style tags; we want a NIP-94 "imeta" tag.
        const meta: string[] = ['imeta'];
        for (const [name, value] of imeta) {
          if (value) meta.push(`${name} ${value}`);
        }
        tags.push(meta);
      }
      if (imageUrls.length) {
        body = `${body}${body && !body.endsWith('\n') ? '\n\n' : ''}${imageUrls.join('\n')}`.trim();
      }

      const event = await publish({
        kind: 1,
        content: body,
        tags,
      });

      setContent('');
      setImageTags([]);
      setImageUrls([]);
      onPublished?.(event);

      // Invalidate relevant feeds so the new chirp shows up.
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      if (replyTo) queryClient.invalidateQueries({ queryKey: ['replies', replyTo.id] });
    } catch (e) {
      toast({
        title: 'Could not publish',
        description: e instanceof Error ? e.message : 'Try again',
        variant: 'destructive',
      });
    }
  };

  const percent = Math.min(100, ([...trimmed].length / MAX_LEN) * 100);

  return (
    <div className={cn('px-4 py-3', !compact && 'border-b', className)}>
      <div className="flex gap-3">
        <Avatar className="h-10 w-10 shrink-0">
          <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
          <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>

        <div className="flex min-w-0 flex-1 flex-col">
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              placeholder ||
              (replyTo ? 'Chirp your reply…' : "What's chirping?")
            }
            className="min-h-[80px] resize-none border-0 px-0 py-2 text-lg shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
          />

          {imageUrls.length > 0 && (
            <div className="mb-3 grid grid-cols-2 gap-2">
              {imageUrls.map((url, i) => (
                <div key={url + i} className="group relative overflow-hidden rounded-xl border">
                  <img src={url} alt="" className="aspect-video w-full object-cover" loading="lazy" />
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    onClick={() => removeImage(i)}
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {quote && (
            <div className="mb-3 rounded-2xl border bg-muted/40 p-3 text-sm">
              <p className="font-medium">Quoting chirp</p>
              <p className="line-clamp-3 text-muted-foreground">{quote.content}</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-primary">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <button
                type="button"
                aria-label="Attach media"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || imageUrls.length >= 4}
                className="rounded-full p-2 transition hover:bg-accent disabled:opacity-40"
              >
                {isUploading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ImagePlus className="h-5 w-5" />
                )}
              </button>
              <button
                type="button"
                aria-label="Add emoji"
                onClick={() => setContent((c) => c + '😊')}
                className="rounded-full p-2 transition hover:bg-accent"
              >
                <Smile className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {trimmed.length > 0 && (
                <div className="flex items-center gap-2">
                  <Progress
                    value={percent}
                    className={cn('h-1.5 w-12', overLimit && '[&>div]:bg-destructive')}
                  />
                  <span
                    className={cn(
                      'text-xs tabular-nums text-muted-foreground',
                      overLimit && 'text-destructive font-semibold',
                    )}
                  >
                    {MAX_LEN - [...trimmed].length}
                  </span>
                </div>
              )}
              <Button
                onClick={submit}
                disabled={!canPost}
                className="h-9 rounded-full px-5 font-semibold"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : replyTo ? (
                  'Reply'
                ) : (
                  'Chirp'
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
