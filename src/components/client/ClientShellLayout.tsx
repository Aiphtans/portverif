import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { BrandMark } from '@/components/public/BrandMark';
import { LanguageSwitcher } from '@/components/public/LanguageSwitcher';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getServerSession } from '@/lib/auth/server-guards';

interface ClientShellLayoutProps {
  readonly locale: AppLocale;
  readonly children: ReactNode;
}

export async function ClientShellLayout({
  locale,
  children,
}: ClientShellLayoutProps) {
  const tNav = await getTranslations({ locale, namespace: 'nav' });
  const tBrand = await getTranslations({ locale, namespace: 'brand' });
  const tDashboardNav = await getTranslations({ locale, namespace: 'dashboard.nav' });
  const tDashboardFooter = await getTranslations({
    locale,
    namespace: 'dashboard.footer',
  });

  const session = await getServerSession();
  const isVerifiedClient = Boolean(session?.emailVerified);
  const isStaff =
    isVerifiedClient &&
    (session?.role === 'admin' || session?.role === 'operator');

  return (
    <AuthProvider>
      <a
        href="#main-content"
        className="sr-only print:hidden focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ocean-navy focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-ocean-navy"
      >
        {tNav('skipToContent')}
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-xs print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href={isVerifiedClient ? '/dashboard' : '/'}
            className="flex min-h-11 items-center gap-2.5 text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            <BrandMark />
            <span className="flex flex-col">
              <span className="font-heading text-base font-bold leading-none tracking-tight text-ocean-navy sm:text-lg">
                {tBrand('name')}
              </span>
              <span className="text-xs font-semibold text-riviera-blue-accessible">
                {tDashboardNav('portalSubtitle')}
              </span>
            </span>
          </Link>

          <nav
            aria-label={tDashboardNav('ariaLabel')}
            className="flex flex-wrap items-center gap-2"
          >
            {isVerifiedClient ? (
              <>
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                >
                  {tDashboardNav('overview')}
                </Link>
                <Link
                  href="/dashboard/profile"
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                >
                  {tDashboardNav('profile')}
                </Link>
              </>
            ) : null}

            {isStaff ? (
              <Link
                href="/terrain"
                className="inline-flex min-h-11 items-center rounded-lg border border-ocean-navy bg-ocean-navy px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                {tDashboardNav('openTerrain')}
              </Link>
            ) : null}

            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-lg px-2.5 py-2 text-sm font-medium text-anthracite transition-colors hover:bg-pearl-grey hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {tDashboardNav('backSite')}
            </Link>

            <Suspense fallback={<div className="h-11 w-[92px]" aria-hidden="true" />}>
              <LanguageSwitcher />
            </Suspense>

            {session ? (
              <SignOutButton className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-white px-3 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60" />
            ) : null}
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-7 sm:px-6 sm:py-10 print:max-w-none print:px-0 print:py-0"
      >
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 print:hidden">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <p className="text-xs leading-relaxed text-slate-600">
            {tDashboardFooter('visualDisclaimer')}
          </p>
        </div>
      </footer>
    </AuthProvider>
  );
}
