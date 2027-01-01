import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { BrandMark } from '@/components/public/BrandMark';
import { LanguageSwitcher } from '@/components/public/LanguageSwitcher';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';

interface ProtectedShellLayoutProps {
  readonly locale: AppLocale;
  readonly children: ReactNode;
}

export async function ProtectedShellLayout({
  locale,
  children,
}: ProtectedShellLayoutProps) {
  const tNav = await getTranslations({ locale, namespace: 'nav' });
  const tBrand = await getTranslations({ locale, namespace: 'brand' });
  const tAuthHeader = await getTranslations({ locale, namespace: 'auth.header' });

  return (
    <AuthProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ocean-navy focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-ocean-navy"
      >
        {tNav('skipToContent')}
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-2.5 text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            <BrandMark />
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
            aria-label={tAuthHeader('ariaLabel')}
            className="flex flex-wrap items-center gap-2.5 sm:gap-4"
          >
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-anthracite transition-colors hover:bg-pearl-grey hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {tAuthHeader('backHome')}
            </Link>
            <Suspense fallback={<div className="h-9 w-[76px]" aria-hidden="true" />}>
              <LanguageSwitcher />
            </Suspense>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        {children}
      </main>
    </AuthProvider>
  );
}
