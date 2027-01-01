import type { Metadata } from 'next';
import { PLACEHOLDER_TO_COMPLETE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Mentions légales',
  description: 'Mentions légales du site PortVerif.',
  alternates: {
    canonical: '/legal/mentions-legales',
  },
};

export default function MentionsLegalesPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <header className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-bold text-ocean-navy">Mentions légales</h1>
        <p className="mt-2 text-sm text-slate-600">
          Document préparatoire — informations juridiques à compléter avant mise en production.
        </p>
      </header>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">1. Éditeur du site</h2>
        <p>Dénomination / Raison sociale : PortVerif — {PLACEHOLDER_TO_COMPLETE}</p>
        <p>Forme juridique et capital social : {PLACEHOLDER_TO_COMPLETE}</p>
        <p>Numéro SIRET / RCS : {PLACEHOLDER_TO_COMPLETE}</p>
        <p>Adresse du siège social : {PLACEHOLDER_TO_COMPLETE}</p>
        <p>Directeur de la publication : {PLACEHOLDER_TO_COMPLETE}</p>
        <p>Email / Téléphone de contact : {PLACEHOLDER_TO_COMPLETE}</p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">2. Hébergement</h2>
        <p>
          Plateforme d’hébergement prévue : Google Cloud / Firebase App Hosting (région Union
          Européenne) — coordonnées contractuelles précises : {PLACEHOLDER_TO_COMPLETE}.
        </p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">3. Nature des prestations présentées</h2>
        <p>
          Les vérifications visuelles effectuées par PortVerif donnent lieu à des comptes rendus
          photographiques horodatés. Elles ne constituent ni une expertise maritime, ni un diagnostic
          technique approfondi, ni un contrôle réglementaire de sécurité.
        </p>
      </section>
    </article>
  );
}
