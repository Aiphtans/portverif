'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export function OperatorSessionExpiredView() {
  const t = useTranslations('terrain.sync');

  return (
    <section
      role="alert"
      className="mx-auto max-w-lg space-y-4 rounded-2xl border border-amber-500 bg-amber-50 p-6 text-amber-950 shadow-xs"
    >
      <h1 className="font-heading text-xl font-bold text-ocean-navy">
        {t('sessionExpiredTitle')}
      </h1>
      <p className="text-sm leading-relaxed text-anthracite">
        {t('sessionExpiredBody')}
      </p>
      <Link
        href="/connexion"
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ocean-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
      >
        {t('reconnectButton')}
      </Link>
    </section>
  );
}
