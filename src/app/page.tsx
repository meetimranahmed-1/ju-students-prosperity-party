import { createClient } from '@/lib/supabase/server';
import {
  fetchPublishedAnnouncements,
  fetchPublishedResources,
} from '@/lib/queries';
import { PublicPortal } from '@/components/portal/PublicPortal';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();
  const [announcements, resources] = await Promise.all([
    fetchPublishedAnnouncements(supabase),
    fetchPublishedResources(supabase),
  ]);

  const telegramUrl =
    process.env.NEXT_PUBLIC_TELEGRAM_URL || 'https://t.me/justudentprosperity';
  const facebookUrl =
    process.env.NEXT_PUBLIC_FACEBOOK_URL ||
    'https://www.facebook.com/ProsperityPartyEthiopia';

  return (
    <PublicPortal
      initialAnnouncements={announcements}
      initialResources={resources}
      telegramUrl={telegramUrl}
      facebookUrl={facebookUrl}
    />
  );
}
