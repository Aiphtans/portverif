import { getTranslations } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { OperatorSyncBanner } from '@/components/operator/OperatorSyncBanner';
import { OperatorSyncProvider } from '@/components/operator/OperatorSyncContext';
import { BrandMark } from '@/components/public/BrandMark';
import { LanguageSwitcher } from '@/components/public/LanguageSwitcher';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getServerSession } from '@/lib/auth/server-guards';

interface OperatorShellLayoutProps {
  readonly locale: AppLocale;
  readonly children: ReactNode;
}

export async function OperatorShellLayout({
  locale,
  children,
}: OperatorShellLayoutProps) {
  const tNav = await getTranslations({ locale, namespace: 'nav' });
  const tBrand = await getTranslations({ locale, namespace: 'brand' });
  const tHeader = await getTranslations({ locale, namespace: 'terrain.header' });

  const session = await getServerSession();
  const isAuthorizedOperator = Boolean(
    session?.emailVerified &&
      (session.role === 'admin' || session.role === 'operator'),
  );

  const shellContent = (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ocean-navy focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-ocean-navy"
      >
        {tNav('skipToContent')}
      </a>

      <header className="border-b border-slate-200 bg-white shadow-xs sm:sticky sm:top-0 sm:z-30">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <Link
            href="/terrain"
            className="flex min-h-11 items-center gap-2 text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            <BrandMark />
            <span className="flex flex-col">
              <span className="font-heading text-base font-bold leading-none tracking-tight text-ocean-navy sm:text-lg">
                {tBrand('name')}
              </span>
              <span className="text-xs font-semibold text-riviera-blue-accessible">
                {tHeader('subtitle')}
              </span>
            </span>
          </Link>

          <nav
            aria-label={tHeader('ariaLabel')}
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/terrain"
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-500 bg-white px-3 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {tHeader('allBoatsLink')}
            </Link>
            <Suspense fallback={<div className="h-11 w-[92px]" aria-hidden="true" />}>
              <LanguageSwitcher />
            </Suspense>
            <SignOutButton className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-white px-3 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60" />
          </nav>
        </div>

        {isAuthorizedOperator ? <OperatorSyncBanner /> : null}
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 sm:px-6 sm:py-7"
      >
        {children}
      </main>
    </>
  );

  return (
    <AuthProvider>
      {isAuthorizedOperator ? (
        <OperatorSyncProvider>{shellContent}</OperatorSyncProvider>
      ) : (
        shellContent
      )}
    </AuthProvider>
  );
}
