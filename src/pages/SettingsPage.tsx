import { useSeoMeta } from '@unhead/react';
import { Moon, Sun, Monitor } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAppContext } from '@/hooks/useAppContext';
import type { Theme } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

const themes: Array<{ value: Theme; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

const SettingsPage = () => {
  useSeoMeta({
    title: 'Settings — ChirpNest',
    description: 'Customize your ChirpNest experience.',
  });

  const { config, updateConfig } = useAppContext();

  const setTheme = (theme: Theme) =>
    updateConfig((prev) => ({ ...prev, theme }));

  return (
    <AppLayout title="Settings">
      <div className="space-y-4 p-4">
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Switch between light, dark, and system themes.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2">
              {themes.map(({ value, label, icon: Icon }) => (
                <Button
                  key={value}
                  variant={config.theme === value ? 'default' : 'outline'}
                  className={cn('h-auto flex-col gap-2 py-4', config.theme === value && 'ring-2 ring-primary')}
                  onClick={() => setTheme(value)}
                >
                  <Icon className="h-5 w-5" />
                  <span>{label}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Relays</CardTitle>
            <CardDescription>
              Your chirps are sent to these relays. Your follow-based relay list (NIP-65) is
              loaded automatically when you log in.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {config.relayMetadata.relays.map((r) => (
                <li
                  key={r.url}
                  className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
                >
                  <span className="truncate">{r.url}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {r.read && r.write ? 'read · write' : r.read ? 'read' : 'write'}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              ChirpNest is an open, decentralized microblog built on the Nostr protocol. Your
              identity, posts, and follows live on Nostr — not on our servers.
            </p>
            <p>
              Vibed with{' '}
              <a
                href="https://shakespeare.diy"
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline"
              >
                Shakespeare
              </a>
              .
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default SettingsPage;
