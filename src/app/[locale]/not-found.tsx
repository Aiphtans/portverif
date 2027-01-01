import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function LocaleNotFoundPage() {
  const t = useTranslations('notFound');

  return (
    <main className="mx-auto flex flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
      <div className="max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
          {t('eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ocean-navy">
          {t('title')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">{t('description')}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-ocean-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible"
          >
            {t('backHome')}
          </Link>
          <Link
            href="/devis"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey"
          >
            {t('requestQuote')}
          </Link>
        </div>
      </div>
    </main>
  );
}
