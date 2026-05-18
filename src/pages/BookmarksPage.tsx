import { useSeoMeta } from '@unhead/react';
import { Bookmark } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/card';

const BookmarksPage = () => {
  useSeoMeta({
    title: 'Bookmarks — ChirpNest',
    description: 'Chirps you saved to read later.',
  });

  return (
    <AppLayout title="Bookmarks">
      <div className="p-6">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Bookmark className="h-10 w-10 text-primary" />
            <h2 className="text-xl font-bold">Save chirps for later</h2>
            <p className="mx-auto max-w-sm text-muted-foreground">
              Bookmarks aren't wired up yet — coming in a future update along with NIP-51 lists.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default BookmarksPage;
