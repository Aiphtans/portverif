import type { Metadata } from 'next';
import { PLACEHOLDER_TO_COMPLETE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Politique de confidentialité (RGPD)',
  description: 'Protection des données personnelles et conformité RGPD de PortVerif.',
  alternates: {
    canonical: '/legal/confidentialite',
  },
};

export default function ConfidentialitePage() {
  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <header className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-bold text-ocean-navy">
          Politique de confidentialité (RGPD)
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Informations relatives à la collecte et à la protection de vos données personnelles.
        </p>
      </header>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">1. Responsable de traitement</h2>
        <p>Responsable de traitement : PortVerif — {PLACEHOLDER_TO_COMPLETE}.</p>
        <p>Contact pour l’exercice des droits RGPD : {PLACEHOLDER_TO_COMPLETE}.</p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">2. Données collectées et finalités</h2>
        <p>
          Les données saisies dans le formulaire de devis (nom, email, téléphone, port d’attache,
          longueur du navire, fréquence souhaitée, message éventuel) sont collectées uniquement pour
          qualifier votre demande et préparer une proposition de service.
        </p>
        <p>
          La protection anti-spam du formulaire repose sur Cloudflare Turnstile. Les informations
          sensibles liées à l’accès physique aux navires (codes ponton, emplacement précis, clés)
          ne sont jamais collectées dans le formulaire public de devis.
        </p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">3. Conservation et droits</h2>
        <p>Durée exacte de conservation des demandes de devis : {PLACEHOLDER_TO_COMPLETE}.</p>
        <p>
          Conformément au RGPD, vous disposez d’un droit d’accès, de rectification, d’effacement, de
          limitation et d’opposition au traitement de vos données en écrivant à :{' '}
          {PLACEHOLDER_TO_COMPLETE}.
        </p>
      </section>
    </article>
  );
}
