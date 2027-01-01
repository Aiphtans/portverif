'use client';

import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';

export function ClientNavLinks() {
  const t = useTranslations('dashboard.nav');
  const pathname = usePathname();

  const isProfile = pathname.startsWith('/dashboard/profile');
  const isOverview =
    pathname === '/dashboard' || pathname.startsWith('/dashboard/reports');

  const linkClass = (active: boolean): string =>
    `inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
      active
        ? 'border-ocean-navy bg-ocean-navy text-white'
        : 'border-slate-500 bg-white text-ocean-navy hover:bg-pearl-grey'
    }`;

  return (
    <>
      <Link
        href="/dashboard"
        aria-current={isOverview ? 'page' : undefined}
        className={linkClass(isOverview)}
      >
        {t('overview')}
      </Link>
      <Link
        href="/dashboard/profile"
        aria-current={isProfile ? 'page' : undefined}
        className={linkClass(isProfile)}
      >
        {t('profile')}
      </Link>
    </>
  );
}
