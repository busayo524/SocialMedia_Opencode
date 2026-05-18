import { ReactNode, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { nip19 } from 'nostr-tools';
import {
  Home,
  Bell,
  Mail,
  Hash,
  User as UserIcon,
  Bookmark,
  Settings,
  Feather,
  Search,
  Menu,
  X,
} from 'lucide-react';
import { LoginArea } from '@/components/auth/LoginArea';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useAuthor } from '@/hooks/useAuthor';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { genUserName } from '@/lib/genUserName';
import { cn } from '@/lib/utils';
import { ComposeBox } from '@/components/feed/ComposeBox';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { TrendingHashtags } from '@/components/feed/TrendingHashtags';
import { WhoToFollow } from '@/components/feed/WhoToFollow';
import { sanitizeUrl } from '@/lib/sanitizeUrl';
import { Logo } from '@/components/Logo';

interface AppLayoutProps {
  children: ReactNode;
  /** Page title shown in the sticky main header. */
  title?: ReactNode;
  /** Optional element rendered to the right of the title. */
  headerRight?: ReactNode;
  /** When true, hides the right sidebar (used on focused pages). */
  hideRightSidebar?: boolean;
}

export function AppLayout({
  children,
  title,
  headerRight,
  hideRightSidebar = false,
}: AppLayoutProps) {
  const { user } = useCurrentUser();
  const author = useAuthor(user?.pubkey);
  const metadata = author.data?.metadata;
  const navigate = useNavigate();

  const [composeOpen, setComposeOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const profileUrl = user ? `/${nip19.npubEncode(user.pubkey)}` : '/';
  const displayName = user
    ? metadata?.display_name || metadata?.name || genUserName(user.pubkey)
    : '';
  const handle = user
    ? metadata?.name
      ? `@${metadata.name}`
      : `@${nip19.npubEncode(user.pubkey).slice(0, 12)}…`
    : '';

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (q.startsWith('npub1') || q.startsWith('nprofile1') || q.startsWith('note1') || q.startsWith('nevent1') || q.startsWith('naddr1')) {
      navigate(`/${q}`);
    } else if (q.startsWith('#')) {
      navigate(`/t/${encodeURIComponent(q.slice(1).toLowerCase())}`);
    } else {
      navigate(`/t/${encodeURIComponent(q.toLowerCase().replace(/^#/, ''))}`);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 border-b bg-background/85 px-3 py-2 backdrop-blur">
        <button
          aria-label="Open menu"
          className="rounded-full p-2 hover:bg-muted"
          onClick={() => setMobileNavOpen(true)}
        >
          {user ? (
            <Avatar className="h-8 w-8">
              <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
              <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
            </Avatar>
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
        <Link to="/" className="text-primary" aria-label="ChirpNest home">
          <Logo className="h-7 w-7" />
        </Link>
        <div className="w-10" />
      </header>

      <div className="mx-auto flex max-w-7xl">
        {/* Desktop left sidebar */}
        <aside className="hidden lg:flex sticky top-0 h-screen w-64 flex-col justify-between border-r px-3 py-4 xl:w-72">
          <div className="flex flex-col gap-1">
            <Link
              to="/"
              className="mb-2 flex items-center gap-2 rounded-full px-3 py-2 text-primary hover:bg-accent"
              aria-label="ChirpNest"
            >
              <Logo className="h-9 w-9" />
              <span className="hidden text-2xl font-bold tracking-tight xl:inline">
                ChirpNest
              </span>
            </Link>

            <NavItem to="/" icon={<Home className="h-6 w-6" />} label="Home" end />
            <NavItem to="/explore" icon={<Hash className="h-6 w-6" />} label="Explore" />
            <NavItem to="/notifications" icon={<Bell className="h-6 w-6" />} label="Notifications" />
            <NavItem to="/messages" icon={<Mail className="h-6 w-6" />} label="Messages" />
            <NavItem to="/bookmarks" icon={<Bookmark className="h-6 w-6" />} label="Bookmarks" />
            {user && (
              <NavItem
                to={profileUrl}
                icon={<UserIcon className="h-6 w-6" />}
                label="Profile"
              />
            )}
            <NavItem to="/settings" icon={<Settings className="h-6 w-6" />} label="Settings" />

            <Button
              className="mt-4 hidden h-12 w-full rounded-full text-base font-semibold xl:flex"
              onClick={() => (user ? setComposeOpen(true) : null)}
              disabled={!user}
            >
              Chirp
            </Button>
            <Button
              size="icon"
              className="mt-4 mx-auto h-12 w-12 rounded-full xl:hidden"
              onClick={() => (user ? setComposeOpen(true) : null)}
              disabled={!user}
              aria-label="Compose chirp"
            >
              <Feather className="h-5 w-5" />
            </Button>
          </div>

          <div className="mt-4">
            {user ? (
              <div className="flex items-center justify-between gap-2 rounded-full p-2 hover:bg-muted">
                <Link to={profileUrl} className="flex min-w-0 items-center gap-2">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
                    <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="hidden min-w-0 flex-col xl:flex">
                    <span className="truncate text-sm font-semibold">{displayName}</span>
                    <span className="truncate text-xs text-muted-foreground">{handle}</span>
                  </div>
                </Link>
                <div className="hidden xl:block">
                  <LoginArea />
                </div>
              </div>
            ) : (
              <LoginArea className="w-full" />
            )}
          </div>
        </aside>

        {/* Main column */}
        <main className="min-h-screen w-full min-w-0 flex-1 border-r">
          {(title || headerRight) && (
            <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b bg-background/85 px-4 py-3 backdrop-blur lg:top-0">
              <h1 className="text-xl font-bold">{title}</h1>
              {headerRight}
            </div>
          )}
          {children}
        </main>

        {/* Right sidebar */}
        {!hideRightSidebar && (
          <aside className="sticky top-0 hidden h-screen w-80 shrink-0 overflow-y-auto px-4 py-4 lg:block xl:w-96">
            <form onSubmit={onSearchSubmit} className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ChirpNest"
                className="rounded-full bg-muted pl-9"
              />
            </form>

            <TrendingHashtags className="mt-4" />
            <WhoToFollow className="mt-4" />

            <footer className="mt-6 px-3 text-xs text-muted-foreground">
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
              </p>
            </footer>
          </aside>
        )}
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t bg-background/95 backdrop-blur lg:hidden">
        <BottomNavItem to="/" icon={<Home className="h-5 w-5" />} label="Home" end />
        <BottomNavItem to="/explore" icon={<Hash className="h-5 w-5" />} label="Explore" />
        <BottomNavItem to="/notifications" icon={<Bell className="h-5 w-5" />} label="Alerts" />
        <BottomNavItem to="/messages" icon={<Mail className="h-5 w-5" />} label="DMs" />
        <BottomNavItem to="/settings" icon={<Settings className="h-5 w-5" />} label="Settings" />
      </nav>

      {/* Mobile FAB compose */}
      {user && (
        <button
          aria-label="Compose chirp"
          onClick={() => setComposeOpen(true)}
          className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 transition hover:bg-primary/90 lg:hidden"
        >
          <Feather className="h-6 w-6" />
        </button>
      )}

      {/* Compose dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-xl p-0">
          <DialogTitle className="sr-only">Compose chirp</DialogTitle>
          <ComposeBox autoFocus onPublished={() => setComposeOpen(false)} />
        </DialogContent>
      </Dialog>

      {/* Mobile drawer */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-full flex-col gap-3 p-4">
            <div className="flex items-center justify-between">
              {user ? (
                <Link
                  to={profileUrl}
                  className="flex items-center gap-3"
                  onClick={() => setMobileNavOpen(false)}
                >
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={sanitizeUrl(metadata?.picture) || undefined} alt="" />
                    <AvatarFallback>{displayName.slice(0, 1).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold">{displayName}</span>
                    <span className="truncate text-xs text-muted-foreground">{handle}</span>
                  </div>
                </Link>
              ) : (
                <LoginArea />
              )}
              <button
                className="rounded-full p-2 hover:bg-muted"
                aria-label="Close menu"
                onClick={() => setMobileNavOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-1">
              <NavItem to="/" icon={<Home className="h-5 w-5" />} label="Home" end onClick={() => setMobileNavOpen(false)} />
              <NavItem to="/explore" icon={<Hash className="h-5 w-5" />} label="Explore" onClick={() => setMobileNavOpen(false)} />
              <NavItem to="/notifications" icon={<Bell className="h-5 w-5" />} label="Notifications" onClick={() => setMobileNavOpen(false)} />
              <NavItem to="/messages" icon={<Mail className="h-5 w-5" />} label="Messages" onClick={() => setMobileNavOpen(false)} />
              <NavItem to="/bookmarks" icon={<Bookmark className="h-5 w-5" />} label="Bookmarks" onClick={() => setMobileNavOpen(false)} />
              {user && (
                <NavItem
                  to={profileUrl}
                  icon={<UserIcon className="h-5 w-5" />}
                  label="Profile"
                  onClick={() => setMobileNavOpen(false)}
                />
              )}
              <NavItem to="/settings" icon={<Settings className="h-5 w-5" />} label="Settings" onClick={() => setMobileNavOpen(false)} />
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

interface NavItemProps {
  to: string;
  icon: ReactNode;
  label: string;
  end?: boolean;
  onClick?: () => void;
}

function NavItem({ to, icon, label, end, onClick }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-4 rounded-full px-3 py-2 text-base transition hover:bg-muted xl:px-4 xl:py-3',
          isActive && 'font-bold',
        )
      }
    >
      {icon}
      <span className="hidden xl:inline">{label}</span>
      <span className="xl:hidden sr-only">{label}</span>
    </NavLink>
  );
}

function BottomNavItem({ to, icon, label, end }: NavItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] text-muted-foreground transition',
          isActive && 'text-primary',
        )
      }
    >
      {icon}
      <span>{label}</span>
    </NavLink>
  );
}
