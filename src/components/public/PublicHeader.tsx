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
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 64 64"
            className="h-9 w-9 shrink-0 rounded-lg"
            aria-hidden="true"
          >
            <rect width="64" height="64" rx="14" fill="#0B2D5B" />
            <path d="M31 8 12 43 31 37Z" fill="#FFFFFF" />
            <path d="M35 9v28l21 6Z" fill="#007BFF" />
            <path
              d="M8 46c13-7 25-7 36-2 6 3 11 3 15 0-7 9-17 11-28 7-10-4-16-4-23 0Z"
              fill="#D4AF37"
            />
            <path
              d="M9 55c11-4 20-3 29 1 8 3 14 2 19-1"
              fill="none"
              stroke="#00C6D7"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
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
