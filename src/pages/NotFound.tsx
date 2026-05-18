import { useSeoMeta } from '@unhead/react';
import { Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AppLayout } from '@/components/layout/AppLayout';

const NotFound = () => {
  const location = useLocation();

  useSeoMeta({
    title: '404 — ChirpNest',
    description: "We couldn't find this page.",
  });

  useEffect(() => {
    console.warn('404:', location.pathname);
  }, [location.pathname]);

  return (
    <AppLayout title="Not found">
      <div className="p-6">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <h2 className="text-3xl font-bold">404</h2>
            <p className="max-w-sm text-muted-foreground">
              We couldn't find that page. The chirp may have flown away, or the link is malformed.
            </p>
            <Button asChild className="rounded-full">
              <Link to="/">Back to Home</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default NotFound;
