import { useSeoMeta } from '@unhead/react';
import { Mail } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent } from '@/components/ui/card';

const MessagesPage = () => {
  useSeoMeta({
    title: 'Messages — ChirpNest',
    description: 'Private direct messages on Nostr.',
  });

  return (
    <AppLayout title="Messages">
      <div className="p-6">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Mail className="h-10 w-10 text-primary" />
            <h2 className="text-xl font-bold">Direct messages coming soon</h2>
            <p className="mx-auto max-w-sm text-muted-foreground">
              Encrypted direct messages (NIP-17) will let you chat privately with anyone on
              Nostr. Stay tuned.
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default MessagesPage;
