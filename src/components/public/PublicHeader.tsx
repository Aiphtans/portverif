import Link from 'next/link';

const NAV_LINKS = [
  { href: '/', label: 'Accueil' },
  { href: '/#ports', label: 'Ports' },
  { href: '/tarifs', label: 'Tarifs' },
] as const;

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue"
        >
          <span
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-ocean-navy text-sm font-bold tracking-tight text-white"
            aria-hidden="true"
          >
            PV
          </span>
          <span className="flex flex-col">
            <span className="text-lg font-bold leading-none tracking-tight text-ocean-navy">
              PortVerif
            </span>
            <span className="text-xs font-medium text-slate-600">
              Antibes – Nice
            </span>
          </span>
        </Link>

        <nav aria-label="Navigation principale" className="flex flex-wrap items-center gap-2 sm:gap-6">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-anthracite transition-colors hover:bg-pearl-grey hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/devis"
            className="inline-flex items-center justify-center rounded-lg bg-ocean-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue"
          >
            Demander un devis
          </Link>
        </nav>
      </div>
    </header>
  );
}
