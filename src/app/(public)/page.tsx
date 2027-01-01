import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/public/JsonLd';
import { ALL_PORTS } from '@/data/ports';
import { PLACEHOLDER_TO_COMPLETE, SITE_NAME, SITE_URL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Conciergerie & vérification technique nautique entre Antibes et Nice',
  description:
    'Surveillance visuelle au port, rondes pré/post-BMS et comptes rendus photographiques horodatés entre Port Vauban (Antibes) et Port Lympia (Nice).',
};

const SAMPLE_CHECKLIST = [
  {
    label: 'Amarres',
    status: 'OK',
    statusClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    note: 'Tensions équilibrées, protections anti-ragage en place.',
  },
  {
    label: 'Pare-battages',
    status: 'OK',
    statusClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    note: 'Alignement et maintien corrects le long du quai.',
  },
  {
    label: 'Fonds de cale',
    status: 'OK',
    statusClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    note: 'Fonds accessibles secs au contrôle visuel.',
  },
  {
    label: 'Vannes',
    status: 'OK',
    statusClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    note: 'Vannes visibles en position conforme, absence de suintement.',
  },
  {
    label: '230V',
    status: 'OK',
    statusClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    note: 'Rallonge de quai verrouillée, voyant d’alimentation actif.',
  },
  {
    label: 'Batteries',
    status: 'À surveiller',
    statusClass: 'bg-amber-50 text-amber-900 border-amber-200',
    note: 'Tension service relevée à 12,3 V au tableau de bord — suivi recommandé.',
  },
  {
    label: 'Aération',
    status: 'OK',
    statusClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    note: 'Ventilation passive vérifiée, absence d’odeur d’humidité.',
  },
  {
    label: 'Contrôle pont',
    status: 'OK',
    statusClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    note: 'Tauds tendus, dalots dégagés, capots fermés.',
  },
] as const;

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Qualification de votre besoin',
    description:
      'Vous indiquez votre port, les caractéristiques du navire et la fréquence souhaitée via le formulaire de devis sécurisé.',
  },
  {
    step: '02',
    title: 'Ronde structurée au ponton',
    description:
      'Un opérateur réalise la vérification visuelle selon la grille définie (routine, pré-BMS, post-BMS ou ponctuelle) avec photos horodatées.',
  },
  {
    step: '03',
    title: 'Compte rendu illustré',
    description:
      'Vous consultez un rapport lisible présentant l’état de chaque point de contrôle et les éventuelles alertes à anticiper.',
  },
] as const;

export default function HomePage() {
  const localBusinessJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: SITE_NAME,
    url: SITE_URL,
    description:
      'Conciergerie et vérification visuelle nautique entre Antibes et Nice : comptes rendus horodatés et suivi post-BMS.',
    telephone: PLACEHOLDER_TO_COMPLETE,
    address: {
      '@type': 'PostalAddress',
      streetAddress: PLACEHOLDER_TO_COMPLETE,
      addressLocality: 'Saint-Laurent-du-Var',
      postalCode: '06700',
      addressCountry: 'FR',
    },
    areaServed: ALL_PORTS.map((port) => ({
      '@type': 'Place',
      name: `${port.name} (${port.city})`,
    })),
  };

  return (
    <>
      <JsonLd data={localBusinessJsonLd} />

      <section className="bg-ocean-navy text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-turquoise">
            Antibes · Juan-les-Pins · Villeneuve-Loubet · Saint-Laurent-du-Var · Nice
          </p>
          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            Conciergerie &amp; vérification technique nautique entre Antibes et Nice
          </h1>
          <p className="mt-4 text-lg font-medium text-champagne-gold">
            La sérénité au port, toute l’année.
          </p>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200">
            Pour les propriétaires non-résidents : rondes visuelles périodiques ou après coup de
            vent (BMS), suivies d’un compte rendu photographique horodaté. Chaque visite est un
            constat visuel structuré, et non une expertise technique ou réglementaire.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/devis"
              className="inline-flex items-center justify-center rounded-lg bg-riviera-blue px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-turquoise hover:text-ocean-navy"
            >
              Demander un devis
            </Link>
            <Link
              href="/tarifs"
              className="inline-flex items-center justify-center rounded-lg border border-white/30 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20"
            >
              Voir les formules indicatives
            </Link>
          </div>
        </div>
      </section>

      <section id="ports" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
            Les 5 ports couverts sur la Côte d’Azur
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Découvrez les points de vigilance locaux, l’exposition météo et les délais post-BMS
            indicatifs pour votre port d’attache.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_PORTS.map((port) => (
            <article
              key={port.slug}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-riviera-blue">
                  {port.postalCode} {port.city}
                </p>
                <h3 className="mt-1.5 text-lg font-bold text-ocean-navy">{port.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{port.heroSummary}</p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                <Link
                  href={`/ports/${port.slug}`}
                  className="text-sm font-semibold text-ocean-navy hover:text-riviera-blue"
                >
                  Fiche port →
                </Link>
                <Link
                  href={`/devis?port=${port.slug}`}
                  className="ml-auto rounded-lg bg-pearl-grey px-3 py-1.5 text-xs font-semibold text-ocean-navy transition-colors hover:bg-ocean-navy hover:text-white"
                >
                  Devis pour ce port
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue">
                Exemple de livrable (données fictives d’illustration)
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
                Aperçu d’un rapport d’inspection visuelle type
              </h2>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
              8 points de contrôle visuel
            </span>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-pearl-grey p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <p className="text-sm font-bold text-ocean-navy">
                  Rapport type — Ronde de routine (illustration)
                </p>
                <p className="text-xs text-slate-600">
                  Constat visuel documenté sur le ponton et les zones accessibles
                </p>
              </div>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                Statut global exemple : À surveiller
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SAMPLE_CHECKLIST.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-ocean-navy">{item.label}</h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${item.statusClass}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.note}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
          Un processus clair en 3 étapes
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {PROCESS_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-ocean-navy text-sm font-bold text-turquoise">
                {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-ocean-navy">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
