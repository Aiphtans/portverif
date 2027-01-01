import Link from 'next/link';
import { ALL_PORTS } from '@/data/ports';
import { PLACEHOLDER_TO_COMPLETE } from '@/lib/site';

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-ocean-navy text-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="text-lg font-bold tracking-tight">PortVerif</p>
            <p className="mt-2 text-sm font-medium text-turquoise">
              La sérénité au port, toute l’année.
            </p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-200">
              Conciergerie et vérification visuelle nautique entre Antibes et Nice. Les rapports de
              visite sont des comptes rendus visuels horodatés et ne constituent ni une expertise
              maritime, ni un contrôle technique ou réglementaire.
            </p>
            <p className="mt-3 text-xs text-slate-300">
              Coordonnées commerciales : {PLACEHOLDER_TO_COMPLETE}
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Ports couverts
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {ALL_PORTS.map((port) => (
                <li key={port.slug}>
                  <Link
                    href={`/ports/${port.slug}`}
                    className="text-slate-200 transition-colors hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
                  >
                    {port.name} ({port.city})
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Informations
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href="/tarifs"
                  className="text-slate-200 transition-colors hover:text-turquoise"
                >
                  Tarifs indicatifs
                </Link>
              </li>
              <li>
                <Link
                  href="/devis"
                  className="text-slate-200 transition-colors hover:text-turquoise"
                >
                  Demander un devis
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/mentions-legales"
                  className="text-slate-200 transition-colors hover:text-turquoise"
                >
                  Mentions légales
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/cgv"
                  className="text-slate-200 transition-colors hover:text-turquoise"
                >
                  Conditions générales (CGV)
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/confidentialite"
                  className="text-slate-200 transition-colors hover:text-turquoise"
                >
                  Politique de confidentialité
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-6 text-xs text-slate-300 sm:flex sm:items-center sm:justify-between">
          <p>© PortVerif — Conciergerie nautique Côte d’Azur. {PLACEHOLDER_TO_COMPLETE}</p>
          <p className="mt-2 sm:mt-0">Secteur : Antibes · Juan-les-Pins · Villeneuve-Loubet · Saint-Laurent-du-Var · Nice</p>
        </div>
      </div>
    </footer>
  );
}
