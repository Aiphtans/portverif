import type { Metadata } from 'next';
import Link from 'next/link';
import { PLACEHOLDER_TO_COMPLETE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Tarifs et formules indicatives',
  description:
    'Présentation des trois formules indicatives PortVerif (Mensuelle, Bimensuelle Sérénité, Ponctuelle / Alerte BMS) entre Antibes et Nice.',
  alternates: {
    canonical: '/tarifs',
  },
};

const PLANS = [
  {
    id: 'mensuel',
    title: 'Formule Mensuelle',
    frequency: '1 visite visuelle planifiée par mois',
    badge: 'Suivi essentiel',
    description:
      'Idéale pour les navires amarrés sur des postes abrités nécessitant un contrôle visuel régulier hors saison.',
    features: [
      'Grille visuelle complète (amarres, pare-battages, pont, cales accessibles, 230V)',
      'Compte rendu photographique horodaté',
      'Signalement rapide en cas d’anomalie constatée',
    ],
    highlighted: false,
  },
  {
    id: 'bimensuel',
    title: 'Formule Bimensuelle Sérénité',
    frequency: '2 visites visuelles planifiées par mois',
    badge: 'La plus demandée',
    description:
      'Conçue pour les propriétaires non-résidents souhaitant une veille régulière toute l’année entre Antibes et Nice.',
    features: [
      '2 rondes visuelles mensuelles espacées d’environ 15 jours',
      'Aération cabine et suivi visuel des tauds, batteries (si accessibles) et fonds',
      'Priorité de planification pour les compléments post-BMS',
    ],
    highlighted: true,
  },
  {
    id: 'ponctuel_bms',
    title: 'Ponctuelle / Alerte BMS',
    frequency: 'Intervention à la demande (pré ou post-BMS)',
    badge: 'À la carte',
    description:
      'Passage ciblé avant ou après un bulletin météo spécial (coup de vent), avant votre arrivée ou durant une absence ponctuelle.',
    features: [
      'Vérification visuelle ciblée des amarres, pare-battages et tauds',
      'Constat photographique horodaté sous délai convenu',
      'Possibilité de compléter une formule mensuelle ou bimensuelle',
    ],
    highlighted: false,
  },
] as const;

export default function TarifsPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div
        role="note"
        className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
      >
        [TARIFS INDICATIFS À CONFIRMER] — Les grilles tarifaires définitives dépendent de la
        longueur du navire, du port d’attache et des options retenues : {PLACEHOLDER_TO_COMPLETE}.
      </div>

      <div className="mt-8 max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-ocean-navy sm:text-4xl">
          Formules de surveillance visuelle au port
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Chaque proposition est établie sur devis après prise en compte de votre port, de la taille
          du bateau et des accès ponton.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <article
            key={plan.id}
            className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${
              plan.highlighted
                ? 'border-riviera-blue-accessible ring-1 ring-riviera-blue-accessible'
                : 'border-slate-200'
            }`}
          >
            <div>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                  plan.highlighted
                    ? 'bg-riviera-blue-accessible text-white'
                    : 'bg-pearl-grey text-ocean-navy'
                }`}
              >
                {plan.badge}
              </span>
              <h2 className="mt-4 text-xl font-bold text-ocean-navy">{plan.title}</h2>
              <p className="mt-1 text-sm font-medium text-riviera-blue-accessible">
                {plan.frequency}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{plan.description}</p>

              <div className="mt-5 rounded-lg border border-slate-200 bg-pearl-grey px-3.5 py-2.5 text-xs font-semibold text-ocean-navy">
                Tarif : sur devis — [TARIFS INDICATIFS À CONFIRMER]
              </div>

              <ul className="mt-5 space-y-2.5 text-sm text-anthracite">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-turquoise"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-5">
              <Link
                href={`/devis?formule=${plan.id}`}
                className={`inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-center text-sm font-semibold transition-colors ${
                  plan.highlighted
                    ? 'bg-ocean-navy text-white hover:bg-riviera-blue-accessible'
                    : 'bg-pearl-grey text-ocean-navy hover:bg-ocean-navy hover:text-white'
                }`}
              >
                Demander un devis ({plan.title})
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
