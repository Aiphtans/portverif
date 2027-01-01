'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export function ClientSessionExpiredView() {
  const t = useTranslations('dashboard.sessionExpired');

  return (
    <section
      role="alert"
      className="mx-auto max-w-lg space-y-4 rounded-2xl border border-amber-500 bg-amber-50 p-6 text-amber-950 shadow-xs"
    >
      <h1 className="font-heading text-xl font-bold text-ocean-navy">
        {t('title')}
      </h1>
      <p className="text-sm leading-relaxed text-anthracite">{t('body')}</p>
      <Link
        href="/connexion"
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ocean-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
      >
        {t('reconnectButton')}
      </Link>
    </section>
  );
}
