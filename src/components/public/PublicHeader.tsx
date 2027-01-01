import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { LanguageSwitcher } from '@/components/public/LanguageSwitcher';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';

interface PublicHeaderProps {
  readonly locale: AppLocale;
}

export async function PublicHeader({ locale }: PublicHeaderProps) {
  const tNav = await getTranslations({ locale, namespace: 'nav' });
  const tBrand = await getTranslations({ locale, namespace: 'brand' });

  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur md:sticky md:top-0 md:z-30">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          <span
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-ocean-navy font-heading text-sm font-bold tracking-tight text-white"
            aria-hidden="true"
          >
            PV
          </span>
          <span className="flex flex-col">
            <span className="font-heading text-lg font-bold leading-none tracking-tight text-ocean-navy">
              {tBrand('name')}
            </span>
            <span className="text-xs font-medium text-slate-600">
              {tBrand('sectorShort')}
            </span>
          </span>
        </Link>

        <nav
          aria-label={tNav('ariaLabel')}
          className="flex flex-wrap items-center gap-1.5 sm:gap-4"
        >
          <Link
            href="/"
            className="rounded-lg px-2 py-1.5 text-sm font-medium text-anthracite transition-colors hover:bg-pearl-grey hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible sm:px-2.5"
          >
            {tNav('home')}
          </Link>
          <Link
            href={{ pathname: '/', hash: 'ports' }}
            className="rounded-lg px-2 py-1.5 text-sm font-medium text-anthracite transition-colors hover:bg-pearl-grey hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible sm:px-2.5"
          >
            {tNav('ports')}
          </Link>
          <Link
            href="/tarifs"
            className="rounded-lg px-2 py-1.5 text-sm font-medium text-anthracite transition-colors hover:bg-pearl-grey hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible sm:px-2.5"
          >
            {tNav('pricing')}
          </Link>
          <Suspense fallback={<div className="h-9 w-[76px]" aria-hidden="true" />}>
            <LanguageSwitcher />
          </Suspense>
          <Link
            href="/devis"
            className="inline-flex items-center justify-center rounded-lg bg-ocean-navy px-3.5 py-2 text-center text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible sm:px-4"
          >
            {tNav('requestQuote')}
          </Link>
        </nav>
      </div>
    </header>
  );
}
