import type { Metadata } from 'next';
import { Suspense } from 'react';
import { QuoteForm } from '@/components/public/QuoteForm';

export const metadata: Metadata = {
  title: 'Demander un devis',
  description:
    'Demandez un devis personnalisé pour la surveillance visuelle et la conciergerie de votre bateau entre Antibes et Nice.',
  alternates: {
    canonical: '/devis',
  },
};

function QuoteFormFallback() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 shadow-sm">
      Chargement du formulaire de devis...
    </div>
  );
}

export default function DevisPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
          Devis personnalisé
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ocean-navy sm:text-4xl">
          Demander un devis PortVerif
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
          Indiquez votre port d’attache entre Antibes et Nice, la longueur du navire et la fréquence
          souhaitée. Votre demande est enregistrée de manière sécurisée afin que nous puissions
          qualifier votre besoin.
        </p>
      </div>

      <Suspense fallback={<QuoteFormFallback />}>
        <QuoteForm />
      </Suspense>
    </div>
  );
}
