const COVERED_PORTS = [
  'Port Vauban (Antibes)',
  'Port Gallice (Juan-les-Pins)',
  'Marina Baie des Anges (Villeneuve-Loubet)',
  'Port de Saint-Laurent-du-Var',
  'Port Lympia (Nice)',
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-6 py-16">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-riviera-blue">
          PortVerif
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-ocean-navy sm:text-4xl">
          La sérénité au port, toute l&apos;année.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-anthracite">
          Conciergerie et vérification visuelle nautique pour les propriétaires de bateaux sur le
          littoral entre Antibes et Nice. Les rapports de visite sont des comptes rendus visuels
          horodatés, et non des expertises techniques ou réglementaires.
        </p>

        <div className="mt-8 border-t border-slate-200 pt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ocean-navy">
            Zone d&apos;intervention
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {COVERED_PORTS.map((port) => (
              <li
                key={port}
                className="flex items-center gap-2 rounded-lg bg-pearl-grey px-3 py-2 text-sm text-anthracite"
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-turquoise" aria-hidden="true" />
                <span>{port}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
