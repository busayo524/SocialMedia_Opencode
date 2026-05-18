import { nip19 } from 'nostr-tools';
import { useParams } from 'react-router-dom';
import { ProfilePage } from './ProfilePage';
import { NotePage } from './NotePage';
import NotFound from './NotFound';

export function NIP19Page() {
  const { nip19: identifier } = useParams<{ nip19: string }>();

  if (!identifier) {
    return <NotFound />;
  }

  let decoded;
  try {
    decoded = nip19.decode(identifier);
  } catch {
    return <NotFound />;
  }

  switch (decoded.type) {
    case 'npub':
      return <ProfilePage pubkey={decoded.data} />;

    case 'nprofile':
      return <ProfilePage pubkey={decoded.data.pubkey} relays={decoded.data.relays} />;

    case 'note':
      return <NotePage eventId={decoded.data} kind={1} />;

    case 'nevent':
      return (
        <NotePage
          eventId={decoded.data.id}
          author={decoded.data.author}
          kind={decoded.data.kind}
        />
      );

    case 'naddr':
      // Addressable events: render a simple "not yet supported" message.
      // ChirpNest focuses on short-form notes; you can implement long-form
      // article rendering here (kind 30023) in the future.
      return <NotFound />;

    default:
      return <NotFound />;
  }
}
