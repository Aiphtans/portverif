import { getTranslations } from 'next-intl/server';
import { getAllPorts } from '@/data/ports';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';

interface PublicFooterProps {
  readonly locale: AppLocale;
}

export async function PublicFooter({ locale }: PublicFooterProps) {
  const tFooter = await getTranslations({ locale, namespace: 'footer' });
  const tBrand = await getTranslations({ locale, namespace: 'brand' });
  const ports = getAllPorts(locale);
  const placeholder = tBrand('placeholderToComplete');

  return (
    <footer className="border-t border-slate-200 bg-ocean-navy text-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="font-heading text-lg font-bold tracking-tight">{tBrand('name')}</p>
            <p className="mt-2 text-sm font-medium text-turquoise">{tBrand('signature')}</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-200">
              {tFooter('description')}
            </p>
            <p className="mt-3 text-xs text-slate-300">
              {tFooter('contactLabel', { placeholder })}
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              {tFooter('portsTitle')}
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {ports.map((port) => (
                <li key={port.slug}>
                  <Link
                    href={{ pathname: '/ports/[slug]', params: { slug: port.slug } }}
                    className="inline-flex min-h-6 items-center text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                  >
                    {port.name} ({port.city})
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              {tFooter('infoTitle')}
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href="/tarifs"
                  className="inline-flex min-h-6 items-center text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                >
                  {tFooter('links.pricing')}
                </Link>
              </li>
              <li>
                <Link
                  href="/devis"
                  className="inline-flex min-h-6 items-center text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                >
                  {tFooter('links.quote')}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/mentions-legales"
                  className="inline-flex min-h-6 items-center text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                >
                  {tFooter('links.legalNotice')}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/cgv"
                  className="inline-flex min-h-6 items-center text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                >
                  {tFooter('links.terms')}
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/confidentialite"
                  className="inline-flex min-h-6 items-center text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                >
                  {tFooter('links.privacy')}
                </Link>
              </li>
              <li>
                <Link
                  href="/connexion"
                  className="inline-flex min-h-6 items-center text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                >
                  {tFooter('links.clientSpace')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-6 text-xs text-slate-300 sm:flex sm:items-center sm:justify-between">
          <p>{tFooter('copyright', { placeholder })}</p>
          <p className="mt-2 sm:mt-0">{tFooter('sectorLine')}</p>
        </div>
      </div>
    </footer>
  );
}
