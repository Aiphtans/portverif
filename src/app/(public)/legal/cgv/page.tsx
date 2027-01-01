import type { Metadata } from 'next';
import { PLACEHOLDER_TO_COMPLETE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Conditions générales de vente (CGV)',
  description: 'Conditions générales de vente et d’intervention PortVerif.',
  alternates: {
    canonical: '/legal/cgv',
  },
};

export default function CgvPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <header className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-bold text-ocean-navy">
          Conditions générales de vente (CGV)
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Trame contractuelle à faire valider avant ouverture commerciale.
        </p>
      </header>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">1. Objet et périmètre</h2>
        <p>
          Les présentes conditions encadrent les prestations de conciergerie nautique et de visite
          visuelle au port proposées par PortVerif sur les ports convenus entre Antibes et Nice.
          Identité complète du prestataire et numéro de TVA : {PLACEHOLDER_TO_COMPLETE}.
        </p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">2. Limites d’intervention et responsabilité</h2>
        <p>
          Les visites réalisées au ponton et à bord portent exclusivement sur les éléments visibles
          et accessibles selon les autorisations confiées par le propriétaire. Elles ne remplacent
          en aucun cas une expertise maritime, une révision mécanique ou un contrôle réglementaire.
        </p>
        <p>Assurance responsabilité civile professionnelle : {PLACEHOLDER_TO_COMPLETE}.</p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">3. Devis, tarifs et résiliation</h2>
        <p>
          Toute prestation fait l’objet d’un devis préalable accepté par le client. Conditions
          tarifaires, modalités de facturation, délais de préavis et droit de rétractation :{' '}
          {PLACEHOLDER_TO_COMPLETE}.
        </p>
      </section>
    </article>
  );
}
